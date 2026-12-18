'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CalendarPlus, ChevronDown, MapPin, Share2, Volume2, VolumeX } from 'lucide-react';
import styles from '../invitation.module.css';
import { createSound, type Sound } from './sound';
import { BULBS, createShow, type Show } from './show';

// 4:00 p.m. in Ibagué (UTC-5 all year)
export const EVENT_START = Date.parse('2026-12-19T16:00:00-05:00');
const EVENT_END = EVENT_START + 2 * 60 * 60 * 1000;

const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Colegio%20Adventista%20de%20Ibagu%C3%A9&query_place_id=ChIJD-1-qhXFOI4RPxVrctdBAOM';
const GOOGLE_CALENDAR_URL = `https://calendar.google.com/calendar/render?${new URLSearchParams({
  action: 'TEMPLATE',
  text: 'Concierto Todo Nuevo',
  dates: '20261219T210000Z/20261219T230000Z',
  ctz: 'America/Bogota',
  location: 'Colegio Adventista de Ibagué, Manzana 41, Etapa 1, Ciudadela Simón Bolívar, Ibagué',
  details: 'Concierto musical Todo Nuevo',
})}`;
const ICS_URL = '/eventos/todo-nuevo/todo-nuevo.ics';
const SHARE_TEXT =
  'Te invito al concierto Todo Nuevo: sábado 19 de diciembre, 4:00 p.m., en el Colegio Adventista de Ibagué.';

const bogotaDay = (t: number) =>
  new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

export function countdown(now: number) {
  if (now >= EVENT_END) return { phase: 'over' } as const;
  if (now >= EVENT_START) return { phase: 'live' } as const;

  const daysAway = (Date.parse(bogotaDay(EVENT_START)) - Date.parse(bogotaDay(now))) / 86_400_000;
  const when = daysAway === 0 ? 'Hoy, sábado' : daysAway === 1 ? 'Mañana, sábado' : 'El sábado';

  const s = Math.floor((EVENT_START - now) / 1000);
  const days = Math.floor(s / 86_400);
  const parts: [number, string][] = [
    [Math.floor(s / 3600) % 24, 'horas'],
    [Math.floor(s / 60) % 60, 'minutos'],
    [s % 60, 'segundos'],
  ];
  if (days > 0) parts.unshift([days, days === 1 ? 'día' : 'días']);
  return { phase: 'before', title: `${when} 19 de diciembre, a las 4:00 p.m.`, parts } as const;
}

const subscribeToClock = (tick: () => void) => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
};
const currentSecond = () => Math.floor(Date.now() / 1000) * 1000;

async function shareInvitation() {
  const url = `${location.origin}/todo-nuevo`;
  if (navigator.share) {
    // Rejects when the person closes the share sheet: nothing to do
    await navigator.share({ title: 'Concierto Todo Nuevo', text: SHARE_TEXT, url }).catch(() => {});
    return;
  }
  window.open(
    `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${url}`)}`,
    '_blank',
    'noopener'
  );
}

function AdventistLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 169.8 170.1" aria-hidden="true">
      <path
        transform="translate(-20.5,-20.6)"
        d="m 128.7,161.7 c -11.5,-1.9 -17.7,3.5 -19.6,8.6 -0.2,0.5 -0.7,0.4 -0.7,0 v -1.6 c 0,-5.7 5.1,-10.9 11.1,-17 l 10,-10 26.6,4.6 c 0,0 7.6,7.6 14.1,14.1 12.5,-14.8 20.1,-34 20.1,-54.9 0,-46.9 -38,-84.9 -84.9,-84.9 -46.9,0 -84.9,38 -84.9,84.9 0,20.9 7.6,40.1 20.1,54.9 6.5,-6.5 14.1,-14.1 14.1,-14.1 l 30.2,-5.2 c 14,-2.4 17.5,0.7 17.5,5.4 0,0.2 -0.2,0.4 -0.4,0.4 h -8.5 c -0.2,0 -0.2,0.2 -0.2,0.4 v 5.2 c 0,0.2 -0.2,0.2 0,0.2 h 8.7 c 0.2,0 0.4,0.2 0.4,0.4 0,0 0,16.9 0,17.3 0,0.4 -0.5,0.5 -0.7,0.1 -1.9,-5.1 -8.1,-10.5 -19.6,-8.6 0,0 -19.9,3.4 -34.7,6 15.2,14.1 35.5,22.8 57.9,22.8 22.4,0 42.7,-8.6 57.9,-22.8 -14.6,-2.8 -34.5,-6.2 -34.5,-6.2 z m -19.5,0.2 c -0.1,0.5 -0.7,0.5 -0.7,0 V 153 c 0,-0.2 0.1,-0.4 0.3,-0.4 h 4.4 c -1.9,2.7 -3.2,5.3 -4,9.3 z m 31.5,-55.5 c 2.1,6.9 0.7,17.4 -9.2,27.4 l -12,11.8 c -0.3,0.3 -0.7,0.8 -1,0.8 h -8.2 c 2,-3 5.4,-6.8 9.2,-10.6 l 8.3,-8.3 C 138.3,117 140,112 140,106.2 c 0.1,-0.4 0.6,-0.4 0.7,0.2 z m -16.3,-6.5 c 6.8,-6.8 8.5,-14.7 3,-19.4 -0.5,-0.4 -0.2,-0.9 0.4,-0.6 6.8,3.1 12.1,14.3 0.5,25.9 l -8.8,8.8 c -6,6 -8.8,8.8 -10.3,16.1 -0.1,0.5 -0.7,0.5 -0.7,0 v -8.9 c 0,-5.7 5,-10.9 11.1,-17 z m -54.1,8 C 68.2,101 69.6,90.5 79.5,80.5 l 26.4,-26.4 c 6,-6 9.1,-8.9 10.6,-16.1 0.1,-0.5 1,-0.5 1,0 v 8.9 c 0,5.7 -5.3,10.9 -11.4,17 L 83.3,86.6 C 72.7,97.2 71,102.1 71,107.9 c 0,0.6 -0.5,0.6 -0.7,0 z m 4,15.7 c -5.9,-7.2 -3.9,-18.4 7.7,-30 l 23.9,-23.9 c 6,-6 9.1,-8.9 10.6,-16.2 0.1,-0.5 1,-0.5 1,0 v 9 c 0,5.7 -5.3,10.9 -11.4,17 l -21.2,21.1 c -4.4,4.4 -13.9,13.8 -10,22.6 0.3,0.6 -0.2,0.9 -0.6,0.4 z m 12.3,-9.2 c -6.8,6.8 -8.5,14.7 -3,19.4 0.5,0.4 0.2,0.9 -0.4,0.6 -6.8,-3.1 -12.1,-14.3 -0.5,-25.9 l 23.2,-23.2 c 6,-6 9.1,-8.8 10.6,-16.1 0.1,-0.5 1,-0.5 1,0 v 8.9 c 0,5.7 -5.3,10.9 -11.4,17 z m 21.9,23 c 0,-5.7 5,-10.9 11.1,-17 l 6.7,-6.7 c 4.4,-4.4 13.8,-13.8 9.9,-22.6 -0.3,-0.6 0.2,-0.9 0.6,-0.4 5.9,7.2 3.9,18.4 -7.7,30 l -9.5,9.5 c -6,6 -8.8,8.9 -10.3,16.2 -0.1,0.5 -0.7,0.5 -0.7,0 v -9 z"
      />
    </svg>
  );
}

function Details() {
  const now = useSyncExternalStore(subscribeToClock, currentSecond, () => null);
  const left = now === null ? null : countdown(now);

  return (
    <div id="detalles" className={styles.details}>
      <section>
        <h2 className={styles.date}>
          {left?.phase === 'before' ? left.title : 'Sábado 19 de diciembre, a las 4:00 p.m.'}
        </h2>
        {left?.phase === 'before' && (
          <div
            className={styles.clock}
            role="timer"
            aria-label="Tiempo que falta para el concierto"
          >
            {left.parts.map(([value, unit]) => (
              <span key={unit}>
                <span className={styles.digits}>{String(value).padStart(2, '0')}</span>
                <span className={styles.unit}>{unit}</span>
              </span>
            ))}
          </div>
        )}
        {left?.phase === 'live' && (
          <p className={styles.status}>El concierto ya comenzó. ¡Todavía estás a tiempo!</p>
        )}
        {left?.phase === 'over' && (
          <p className={styles.status}>Gracias por acompañarnos en Todo Nuevo.</p>
        )}
      </section>

      <section>
        <h2 className={styles.label}>Dónde</h2>
        <address className={styles.address}>
          Colegio Adventista
          <br />
          de Ibagué
        </address>
        <p className={styles.muted}>
          Manzana 41, Etapa 1
          <br />
          Ciudadela Simón Bolívar
        </p>
        <a className={styles.primary} href={MAPS_URL} target="_blank" rel="noopener noreferrer">
          <MapPin aria-hidden="true" size={18} />
          Cómo llegar
        </a>
      </section>

      <section>
        <h2 className={styles.label}>Guárdalo en tu calendario</h2>
        <div className={styles.row}>
          <a
            className={styles.secondary}
            href={GOOGLE_CALENDAR_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CalendarPlus aria-hidden="true" size={17} />
            Google Calendar
          </a>
          {/* Safari opens .ics files straight into the Calendar app */}
          <a className={styles.secondary} href={ICS_URL}>
            <CalendarPlus aria-hidden="true" size={17} />
            iPhone u Outlook
          </a>
        </div>
      </section>

      <blockquote className={styles.verse}>
        <p>«He aquí, yo hago nuevas todas las cosas».</p>
        <cite>Apocalipsis 21:5</cite>
      </blockquote>

      <section>
        <h2 className={styles.label}>¿A quién te gustaría traer?</h2>
        <p className={styles.muted}>Comparte esta invitación con un amigo o con tu familia.</p>
        <button type="button" className={styles.primary} onClick={shareInvitation}>
          <Share2 aria-hidden="true" size={18} />
          Compartir invitación
        </button>
      </section>

      <footer className={styles.footer}>
        <AdventistLogo className={styles.footerLogo} />
        <Link href="/">Conoce la Iglesia Adventista El Jordán</Link>
      </footer>
    </div>
  );
}

export default function Invitation() {
  // "opening" lasts while the curtain moves, until the logo has room to shine
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  const [left, setLeft] = useState(BULBS);
  const [muted, setMuted] = useState(false);
  const scene = useRef<HTMLCanvasElement>(null);
  const decor = useRef<HTMLCanvasElement>(null);
  const header = useRef<HTMLElement>(null);
  const seats = useRef<HTMLDivElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const show = useRef<Show | null>(null);
  const sound = useRef<Sound | null>(null);

  function open() {
    sound.current?.unlock();
    // Without WebGL there is no curtain to wait for
    setPhase(show.current ? 'opening' : 'open');
    show.current?.open();
  }

  function close() {
    sound.current?.stop();
    show.current?.close();
    setLeft(BULBS);
    setPhase('closed');
  }

  useEffect(() => {
    const audio = createSound();
    sound.current = audio;
    show.current = createShow(scene.current!, decor.current!, header.current!, seats.current!, {
      onLight: (lit) => {
        audio.light(lit);
        navigator.vibrate?.(8);
        setLeft(BULBS - lit);
      },
      onCurtain: () => {
        audio.curtain();
        setPhase('opening');
      },
      onOpen: () => setPhase('open'),
      onTap: () => openButton.current?.click(),
    });
    return () => {
      show.current?.destroy();
      audio.close();
    };
  }, []);

  return (
    <main className={styles.page} data-phase={phase}>
      <h1 className="sr-only">Invitación al concierto Todo Nuevo</h1>

      <section className={styles.stage}>
        <canvas ref={scene} className={styles.canvas} aria-hidden="true" />
        <canvas
          ref={decor}
          className={styles.canvas}
          aria-hidden="true"
          onPointerDown={() => sound.current?.unlock()}
          onPointerUp={() => sound.current?.unlock()}
        />

        <header ref={header} className={styles.header}>
          <AdventistLogo className={styles.church} />
          <span>
            Iglesia Adventista del Séptimo Día
            <br />
            Jordán, Ibagué
          </span>
          <button
            type="button"
            className={styles.sound}
            aria-label="Música"
            aria-pressed={!muted}
            onClick={() => {
              sound.current?.mute(!muted);
              setMuted(!muted);
            }}
          >
            {muted ? (
              <VolumeX aria-hidden="true" size={20} />
            ) : (
              <Volume2 aria-hidden="true" size={20} />
            )}
          </button>
        </header>

        <div className={styles.center} aria-live="polite">
          {phase === 'open' ? (
            <div className={styles.program}>
              <div className={styles.logo}>
                <p className={styles.kind}>
                  <span>Concierto</span> <span>musical</span>
                </p>
                <Image
                  src="/eventos/todo-nuevo/logo.webp"
                  alt="Todo Nuevo"
                  width={866}
                  height={637}
                  loading="eager"
                  unoptimized
                />
                <span className={styles.star} aria-hidden="true" />
              </div>
              <p className={styles.welcome}>
                Tú eres especial para Dios y Él quiere que estés aquí.
              </p>
              <p className={styles.facts}>
                <strong>Sábado 19 de diciembre, 4:00 p.m.</strong>
                <br />
                Colegio Adventista de Ibagué
              </p>
              <div className={styles.actions}>
                <a href="#detalles" className={styles.pill}>
                  Ver los detalles
                  <ChevronDown aria-hidden="true" size={18} />
                </a>
                <button type="button" className={styles.quiet} onClick={close}>
                  Cerrar el telón
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.invite} data-leaving={phase === 'opening' || undefined}>
              <p className={styles.headline}>Te invitamos a un concierto de Navidad</p>
              <p className={styles.hint}>
                {left === BULBS
                  ? 'Enciende las luces para abrir el telón.'
                  : left <= 1
                    ? 'Falta una luz'
                    : `Faltan ${left} luces`}
              </p>
              <button ref={openButton} type="button" className={styles.pill} onClick={open}>
                Abrir la invitación
              </button>
            </div>
          )}
        </div>

        <div ref={seats} className={styles.seats} />
      </section>

      {phase === 'open' && <Details />}
    </main>
  );
}
