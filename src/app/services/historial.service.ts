import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { BehaviorSubject, Observable, firstValueFrom, forkJoin, timeout } from 'rxjs';
import type { SQLiteDBConnection, capSQLiteSet } from '@capacitor-community/sqlite';
import { ApiService, Recibo, ReciboGas, ConsumosResponse } from './api.service';
import { mensajeErrorApi } from './mensaje-error-api';
import { environment } from '../../environments/environment';

export interface Fila {
  id: number;
  fechaCreacion?: string;
  total: number | string;
}
interface Detalle {
  gas?: ReciboGas;
  energia?: Recibo;
  consumos?: ConsumosResponse;
}
interface Cambio {
  tipo: 'gas' | 'energia';
  recibo: number;
  eliminado: number;
  cursor: string;
}
const frescura = 5 * 60000;

@Injectable({ providedIn: 'root' })
export class HistorialService {
  readonly nativo = Capacitor.isNativePlatform();
  readonly cambios = new BehaviorSubject(0);
  readonly aviso = signal('');
  readonly sincronizando = signal(false);
  private api = inject(ApiService);
  private http = inject(HttpClient);
  private conexion?: Promise<SQLiteDBConnection>;
  private activa?: Promise<void>;
  private pendiente = false;

  constructor() {
    if (!this.nativo) return;
    void Network.addListener('networkStatusChange', (estado) => {
      if (estado.connected) void this.actualizar(true);
      else this.aviso.set('Sin conexión. Se muestran los datos descargados.');
    });
    void App.addListener('appStateChange', (estado) => {
      if (estado.isActive) void this.actualizar();
    });
    this.api.guardado.subscribe(() => void this.actualizar(true));
  }

  private gestor?: import('@capacitor-community/sqlite').SQLiteConnection;

  private async abrir() {
    if (!environment.apiKey) throw new Error('Falta la clave de la aplicación');
    const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
    const sqlite = (this.gestor ??= new SQLiteConnection(CapacitorSQLite));
    const hash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(JSON.stringify([environment.apiUrl, environment.apiKey]))
    );
    const nombre =
      'historial_' + Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('');
    const db = (await sqlite.isConnection(nombre, false)).result
      ? await sqlite.retrieveConnection(nombre, false)
      : await sqlite.createConnection(nombre, false, 'no-encryption', 1, false);
    if (!(await db.isDBOpen()).result) await db.open();
    await db.execute(`CREATE TABLE IF NOT EXISTS historial(tipo TEXT, id INTEGER, fechaCreacion TEXT, total, detalle TEXT NOT NULL, PRIMARY KEY(tipo,id));
      CREATE TABLE IF NOT EXISTS pendientes_confirmacion(tipo TEXT, id INTEGER, PRIMARY KEY(tipo,id));
      CREATE TABLE IF NOT EXISTS sincronizacion(id INTEGER PRIMARY KEY, cursor TEXT NOT NULL, fecha INTEGER NOT NULL);
      INSERT OR IGNORE INTO sincronizacion VALUES(1,'0',0);`);
    return db;
  }

  private db() {
    return (this.conexion ??= this.abrir().catch((error) => {
      this.conexion = undefined;
      throw error;
    }));
  }

  async listar(gas: boolean): Promise<Fila[]> {
    return (
      (
        await (
          await this.db()
        ).query(
          `SELECT id,fechaCreacion,total FROM historial WHERE tipo=? ORDER BY ${
            gas ? 'id DESC' : 'fechaCreacion DESC, id DESC'
          }`,
          [gas ? 'gas' : 'energia']
        )
      ).values ?? []
    );
  }

  async detalle(gas: boolean, id: number): Promise<{ datos: Detalle; ultimo: boolean } | undefined> {
    const filas = (
      await (
        await this.db()
      ).query(
        `SELECT detalle,id=(SELECT id FROM historial WHERE tipo=h.tipo ORDER BY ${
          gas ? 'id DESC' : 'fechaCreacion DESC, id DESC'
        } LIMIT 1) AS ultimo FROM historial h WHERE tipo=? AND id=?`,
        [gas ? 'gas' : 'energia', id]
      )
    ).values;
    return filas?.length
      ? { datos: JSON.parse(filas[0].detalle), ultimo: Boolean(filas[0].ultimo) }
      : undefined;
  }

  actualizar(forzar = false): Promise<void> {
    if (this.activa) {
      this.pendiente ||= forzar;
      return this.activa;
    }
    this.activa = this.sincronizar(forzar)
      .catch((error: unknown) => {
        this.aviso.set(
          mensajeErrorApi(
            error,
            error instanceof Error && error.name === 'TimeoutError'
              ? 'El servidor tardó demasiado en responder. Vuelve a intentar.'
              : 'No se pudo completar la descarga o guardarla en el teléfono.'
          )
        );
      })
      .finally(() => {
        this.activa = undefined;
        this.sincronizando.set(false);
        if (this.pendiente) {
          this.pendiente = false;
          void this.actualizar(true);
        }
      });
    return this.activa;
  }

  private leer<T>(peticion: Observable<T>) {
    return firstValueFrom(peticion.pipe(timeout(20000)));
  }

  private async descargarDetalle(c: Pick<Cambio, 'tipo' | 'recibo'>): Promise<capSQLiteSet> {
    const datos: Detalle = {};
    let fila: Fila;
    if (c.tipo === 'gas') {
      const gas = await this.leer(this.api.getReciboGas(c.recibo));
      if (gas.idReciboGas !== c.recibo || !Array.isArray(gas.consumos)) throw new Error('Detalle inválido');
      datos.gas = gas;
      fila = { id: c.recibo, fechaCreacion: gas.fechaCreacion, total: gas.precio };
    } else {
      const { recibo, consumos } = await this.leer(
        forkJoin({
          recibo: this.api.getReciboPorId(c.recibo),
          consumos: this.api.getConsumosDeRecibo(c.recibo),
        })
      );
      if (recibo.message.idRecibo !== c.recibo || !Array.isArray(consumos.message))
        throw new Error('Detalle inválido');
      datos.energia = recibo.message;
      datos.consumos = consumos;
      fila = {
        id: c.recibo,
        fechaCreacion: recibo.message.fechaCreacion,
        total: recibo.message.precioTotal,
      };
    }
    return {
      statement: 'INSERT OR REPLACE INTO historial VALUES(?,?,?,?,?)',
      values: [c.tipo, fila.id, fila.fechaCreacion ?? null, fila.total, JSON.stringify(datos)],
    };
  }

  private async descargaInicialCompatible(db: SQLiteDBConnection) {
    const [gas, energia] = await Promise.all([
      this.leer(this.api.getRecibosGas()),
      this.leer(this.api.getRecibos()),
    ]);
    const recibos = [
      ...gas.map((r) => ({ tipo: 'gas' as const, recibo: r.idReciboGas })),
      ...energia.message.map((r) => ({ tipo: 'energia' as const, recibo: r.idRecibo! })),
    ];
    for (let i = 0; i < recibos.length; i += 50) {
      const lote: capSQLiteSet[] = [];
      for (const r of recibos.slice(i, i + 50)) {
        lote.push(await this.descargarDetalle(r));
        lote.push({
          statement: 'INSERT OR IGNORE INTO pendientes_confirmacion VALUES(?,?)',
          values: [r.tipo, r.recibo],
        });
      }
      await db.executeSet(lote, true);
      this.cambios.next(this.cambios.value + 1);
    }
    // El cursor sigue en cero hasta que el servidor entregue su primera revisión real.
    await db.run('UPDATE sincronizacion SET fecha=? WHERE id=1', [Date.now()]);
  }

  private async sincronizar(forzar: boolean) {
    if (!(await Network.getStatus()).connected) {
      this.aviso.set('Sin conexión. Se muestran los datos descargados.');
      return;
    }
    const db = await this.db();
    const meta = (await db.query('SELECT cursor,fecha FROM sincronizacion WHERE id=1')).values![0];
    if (!forzar && Date.now() - meta.fecha < frescura) return;
    this.sincronizando.set(true);
    let cursor: string = meta.cursor;
    for (;;) {
      let pagina: { cambios: Cambio[]; mas: boolean };
      try {
        pagina = await this.leer(
          this.http.get<typeof pagina>(environment.apiUrl + '/historial/cambios', { params: { cursor } })
        );
      } catch (error) {
        if (!(error instanceof HttpErrorResponse) || ![404, 503].includes(error.status)) throw error;
        if (cursor === '0' && !meta.fecha) await this.descargaInicialCompatible(db);
        this.aviso.set('La sincronización incremental está pendiente en el servidor.');
        return;
      }
      if (
        !Array.isArray(pagina.cambios) ||
        typeof pagina.mas !== 'boolean' ||
        (pagina.mas && !pagina.cambios.length)
      )
        throw new Error('Página inválida');
      const lote: capSQLiteSet[] = [];
      for (const c of pagina.cambios) {
        if (
          !['gas', 'energia'].includes(c.tipo) ||
          !Number.isSafeInteger(c.recibo) ||
          c.recibo < 1 ||
          ![0, 1].includes(c.eliminado) ||
          !/^\d+$/.test(c.cursor) ||
          BigInt(c.cursor) <= BigInt(cursor)
        )
          throw new Error('Cambio inválido');
        cursor = c.cursor;
        lote.push({
          statement: 'DELETE FROM pendientes_confirmacion WHERE tipo=? AND id=?',
          values: [c.tipo, c.recibo],
        });
        if (c.eliminado) {
          lote.push({ statement: 'DELETE FROM historial WHERE tipo=? AND id=?', values: [c.tipo, c.recibo] });
          continue;
        }
        lote.push(await this.descargarDetalle(c));
      }
      if (!pagina.mas) {
        lote.push({
          statement:
            'DELETE FROM historial WHERE EXISTS (SELECT 1 FROM pendientes_confirmacion p WHERE p.tipo=historial.tipo AND p.id=historial.id)',
          values: [],
        });
        lote.push({ statement: 'DELETE FROM pendientes_confirmacion', values: [] });
      }
      lote.push({
        statement: 'UPDATE sincronizacion SET cursor=?,fecha=? WHERE id=1',
        values: [cursor, pagina.mas ? 0 : Date.now()],
      });
      await db.executeSet(lote, true);
      this.aviso.set('');
      this.cambios.next(this.cambios.value + 1);
      if (!pagina.mas) break;
    }
  }
}
