import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';

/** Fenómeno que el inicio dibuja sobre la foto. */
export type TipoClima = 'despejado' | 'nublado' | 'niebla' | 'llovizna' | 'lluvia' | 'nieve' | 'granizo' | 'tormenta';

export interface Clima {
  tipo: TipoClima;
  descripcion: string;
  temperatura: number | null;
  esDia: boolean;
  lugar: string;
  /** Probabilidad de lluvia de la hora actual (0-100), si el pronóstico la trae. */
  probabilidadLluvia?: number | null;
  /** 'gps' cuando viene de la ubicación del minero; 'referencia' cuando se usa La Rinconada. */
  fuente: 'gps' | 'referencia' | 'demo';
}

interface RespuestaOpenMeteo {
  current?: { time?: string; temperature_2m?: number; weather_code?: number; is_day?: number; precipitation?: number };
  hourly?: Record<string, (number | string | null)[]>;
}

/**
 * Modelos meteorológicos que se comparan. Ninguno acierta siempre en el altiplano: si al menos dos ven
 * lluvia, nieve o granizo en la hora actual, se muestra eso aunque el modelo principal diga "nublado".
 */
const MODELOS = ['best_match', 'gfs_seamless', 'jma_seamless', 'ukmo_seamless', 'icon_seamless'];
const MINIMO_MODELOS_CON_PRECIPITACION = 2;

/** Códigos WMO de llovizna, lluvia, nieve, granizo o tormenta. */
function esPrecipitacion(codigo: number): boolean {
  return (codigo >= 51 && codigo <= 67) || (codigo >= 71 && codigo <= 77) || (codigo >= 80 && codigo <= 86) || codigo >= 95;
}

/** Gravedad para elegir el fenómeno que se dibuja cuando los modelos no coinciden. */
function gravedad(codigo: number): number {
  if (codigo >= 95) return 6;
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86 || codigo === 66 || codigo === 67) return 5;
  if ((codigo >= 61 && codigo <= 65) || (codigo >= 80 && codigo <= 82)) return 4;
  if (codigo >= 51 && codigo <= 57) return 3;
  return 0;
}

/**
 * Combina los modelos de la hora actual. Devuelve el código a mostrar (el del modelo principal si nadie ve
 * precipitación) y la probabilidad de lluvia del modelo principal.
 */
function combinarModelos(r: RespuestaOpenMeteo): { codigo: number; probabilidad: number | null } {
  const principal = r.current?.weather_code ?? 3;
  const horas = r.hourly?.['time'] as string[] | undefined;
  const hora = r.current?.time ? `${r.current.time.slice(0, 13)}:00` : null;
  const i = horas && hora ? horas.indexOf(hora) : -1;
  if (i < 0) return { codigo: principal, probabilidad: null };
  const precipitan: number[] = [];
  for (const modelo of MODELOS) {
    const codigo = r.hourly?.[`weather_code_${modelo}`]?.[i];
    const mm = r.hourly?.[`precipitation_${modelo}`]?.[i];
    if (typeof codigo !== 'number') continue;
    if (esPrecipitacion(codigo) || (typeof mm === 'number' && mm >= 0.1)) precipitan.push(esPrecipitacion(codigo) ? codigo : 51);
  }
  const prob = r.hourly?.['precipitation_probability_best_match']?.[i];
  const probabilidad = typeof prob === 'number' ? prob : null;
  if (esPrecipitacion(principal)) return { codigo: principal, probabilidad };
  if (precipitan.length >= MINIMO_MODELOS_CON_PRECIPITACION) {
    // Se elige el fenómeno que más modelos ven; a igualdad, el más intenso.
    const conteo = new Map<number, number>();
    for (const c of precipitan) conteo.set(gravedad(c), (conteo.get(gravedad(c)) ?? 0) + 1);
    const [nivel] = [...conteo.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    return { codigo: precipitan.find((c) => gravedad(c) === nivel)!, probabilidad };
  }
  return { codigo: principal, probabilidad };
}

/** Localidades mineras y ciudades de Puno para nombrar la ubicación sin enviar datos a terceros. */
const LUGARES = [
  { nombre: 'La Rinconada', lat: -14.6297, lon: -69.4467 },
  { nombre: 'Ananea', lat: -14.6789, lon: -69.5339 },
  { nombre: 'Cojata', lat: -15.0167, lon: -69.3667 },
  { nombre: 'Putina', lat: -14.9136, lon: -69.8683 },
  { nombre: 'Crucero', lat: -14.3628, lon: -70.0244 },
  { nombre: 'Sandia', lat: -14.3236, lon: -69.4669 },
  { nombre: 'Azángaro', lat: -14.9083, lon: -70.1964 },
  { nombre: 'Juliaca', lat: -15.4997, lon: -70.1333 },
  { nombre: 'Puno', lat: -15.8402, lon: -70.0219 },
];
const REFERENCIA = LUGARES[0];
const REFRESCO_MS = 15 * 60 * 1000;

/** Códigos WMO que devuelve Open-Meteo. */
function interpretar(codigo: number): { tipo: TipoClima; descripcion: string } {
  if (codigo === 0) return { tipo: 'despejado', descripcion: 'Despejado' };
  if (codigo <= 2) return { tipo: 'nublado', descripcion: 'Parcialmente nublado' };
  if (codigo === 3) return { tipo: 'nublado', descripcion: 'Nublado' };
  if (codigo === 45 || codigo === 48) return { tipo: 'niebla', descripcion: 'Neblina' };
  if (codigo >= 51 && codigo <= 57) return { tipo: 'llovizna', descripcion: 'Llovizna' };
  if (codigo === 66 || codigo === 67) return { tipo: 'granizo', descripcion: 'Lluvia helada' };
  if ((codigo >= 61 && codigo <= 65) || (codigo >= 80 && codigo <= 82)) return { tipo: 'lluvia', descripcion: 'Lluvia' };
  if (codigo === 77) return { tipo: 'granizo', descripcion: 'Granizo fino' };
  if ((codigo >= 71 && codigo <= 75) || codigo === 85 || codigo === 86) return { tipo: 'nieve', descripcion: 'Nevando' };
  if (codigo === 96 || codigo === 99) return { tipo: 'granizo', descripcion: 'Tormenta con granizo' };
  if (codigo === 95) return { tipo: 'tormenta', descripcion: 'Tormenta eléctrica' };
  return { tipo: 'nublado', descripcion: 'Nublado' };
}

function distanciaKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function nombrarLugar(lat: number, lon: number): string {
  const cercano = LUGARES
    .map((l) => ({ ...l, km: distanciaKm(lat, lon, l.lat, l.lon) }))
    .sort((a, b) => a.km - b.km)[0];
  if (cercano.km <= 12) return cercano.nombre;
  if (cercano.km <= 60) return `Cerca de ${cercano.nombre}`;
  return 'Tu ubicación';
}

/**
 * Clima real del lugar del minero (Open-Meteo, gratuito y sin clave).
 * Usa el GPS solo si el minero ya dio permiso o pulsa "Usar mi ubicación"; si no, La Rinconada.
 */
@Injectable({ providedIn: 'root' })
export class ClimaService {
  private readonly http = inject(HttpClient);
  private temporizador: ReturnType<typeof setInterval> | null = null;
  private coordenadas = { lat: REFERENCIA.lat, lon: REFERENCIA.lon, lugar: REFERENCIA.nombre, fuente: 'referencia' as Clima['fuente'] };

  readonly clima = signal<Clima | null>(null);
  readonly buscandoUbicacion = signal(false);
  readonly avisoUbicacion = signal('');
  readonly usaGps = computed(() => this.clima()?.fuente === 'gps');
  readonly gpsDisponible = typeof navigator !== 'undefined' && 'geolocation' in navigator;

  /** Arranca el clima. `demo` (por ejemplo ?clima=nieve&hora=noche) fuerza un escenario para presentaciones. */
  iniciar(demo?: { tipo?: string | null; hora?: string | null }): void {
    if (demo?.tipo) {
      const tipo = demo.tipo as TipoClima;
      const descripciones: Record<TipoClima, string> = {
        despejado: 'Despejado', nublado: 'Nublado', niebla: 'Neblina', llovizna: 'Llovizna',
        lluvia: 'Lluvia', nieve: 'Nevando', granizo: 'Granizo', tormenta: 'Tormenta eléctrica',
      };
      if (tipo in descripciones) {
        this.clima.set({ tipo, descripcion: descripciones[tipo], temperatura: tipo === 'nieve' ? -4 : 3,
          esDia: demo.hora !== 'noche', lugar: REFERENCIA.nombre, fuente: 'demo' });
        return;
      }
    }
    this.consultar();
    if (!this.temporizador) this.temporizador = setInterval(() => this.consultar(), REFRESCO_MS);
    // Si el minero ya autorizó la ubicación antes, se usa sin volver a preguntar.
    const permisos = (navigator as Navigator & { permissions?: Permissions }).permissions;
    permisos?.query({ name: 'geolocation' as PermissionName })
      .then((estado) => { if (estado.state === 'granted') this.usarMiUbicacion(); })
      .catch(() => undefined);
  }

  detener(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
  }

  usarMiUbicacion(): void {
    if (!this.gpsDisponible || this.buscandoUbicacion()) return;
    this.buscandoUbicacion.set(true);
    this.avisoUbicacion.set('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.coordenadas = { lat: coords.latitude, lon: coords.longitude,
          lugar: nombrarLugar(coords.latitude, coords.longitude), fuente: 'gps' };
        this.buscandoUbicacion.set(false);
        this.consultar();
      },
      (error) => {
        this.buscandoUbicacion.set(false);
        this.avisoUbicacion.set(error.code === error.PERMISSION_DENIED
          ? 'Sin permiso de ubicación: mostramos el clima de La Rinconada.'
          : 'No pudimos ubicarte: mostramos el clima de La Rinconada.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  }

  private consultar(): void {
    const { lat, lon, lugar, fuente } = this.coordenadas;
    const url = 'https://api.open-meteo.com/v1/forecast';
    this.http.get<RespuestaOpenMeteo>(url, {
      params: { latitude: lat.toFixed(4), longitude: lon.toFixed(4),
        current: 'temperature_2m,weather_code,is_day,precipitation',
        hourly: 'weather_code,precipitation,precipitation_probability',
        models: MODELOS.join(','), past_hours: '1', forecast_hours: '2', timezone: 'auto' },
    }).subscribe({
      next: (r) => {
        const actual = r.current;
        if (!actual || actual.weather_code === undefined) return;
        const { codigo, probabilidad } = combinarModelos(r);
        const { tipo, descripcion } = interpretar(codigo);
        this.clima.set({ tipo, descripcion, temperatura: actual.temperature_2m ?? null,
          esDia: actual.is_day !== 0, lugar, fuente, probabilidadLluvia: probabilidad });
      },
      // Sin conexión o API caída: el inicio se queda con la foto, sin efectos.
      error: () => undefined,
    });
  }
}
