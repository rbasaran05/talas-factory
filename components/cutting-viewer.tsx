'use client';
import {useEffect, useRef, useState} from 'react';
import {Focus, Mouse, Pause, Play, RotateCcw} from 'lucide-react';
import {cuttingFrame, CUT_DURATION, isHorizontal, isLathe, isSideMilling, type CutStage} from '../lib/cutting-motion';
import type {ToolLesson} from '../lib/tool-education';
import {CuttingFallback} from './cutting-fallback';
import type {createCuttingScene} from './cutting-scene';

const STAGES: Record<CutStage, string> = {approach: 'Yaklaşma', cut: 'İşleme', withdraw: 'Geri çekilme'};
type Runtime = ReturnType<typeof createCuttingScene>;

export function CuttingViewer({lesson}: {lesson: ToolLesson}) {
  const host = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLInputElement>(null);
  const runtime = useRef<Runtime | null>(null);
  const selected = useRef(lesson.id);
  const wake = useRef(() => {});
  const clock = useRef({value: 0, speed: 1, playing: false, autoPlay: false, inView: false});
  const lastStage = useRef<CutStage>('approach');
  const [stage, setStage] = useState<CutStage>('approach');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  useEffect(() => {
    const mount = host.current;
    if (!mount) return;
    let unmounted = false;
    let animation = 0;
    let last = 0;
    const time = clock.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    function draw() {
      runtime.current?.draw(time.value);
      const next = cuttingFrame(selected.current, time.value).stage;
      if (lastStage.current !== next) {
        lastStage.current = next;
        setStage(next);
      }
      if (timeline.current) timeline.current.value = String(Math.round(time.value * 1000));
    }

    function tick(now: number) {
      animation = 0;
      if (!last) last = now;
      const step = Math.min(.12, (now - last) / 1000);
      last = now;
      time.value += step * time.speed / CUT_DURATION;
      if (time.value >= 1) {
        time.value = 1;
        time.playing = false;
        setPlaying(false);
      }
      draw();
      schedule();
    }

    function schedule() {
      const shouldRun = !!runtime.current && !document.hidden && time.inView && time.playing;
      if (shouldRun && !animation) animation = requestAnimationFrame(tick);
      if (!shouldRun) {
        cancelAnimationFrame(animation);
        animation = 0;
        last = 0;
      }
    }
    const pausedByPreference = () => {
      if (!reduced.matches) return;
      time.autoPlay = false;
      time.playing = false;
      setPlaying(false);
      schedule();
    };
    const view = new IntersectionObserver(([entry]) => {
      time.inView = entry.isIntersecting;
      schedule();
      if (entry.isIntersecting) viewReady();
    });
    const onLost = (event?: Event) => {
      event?.preventDefault();
      runtime.current?.dispose();
      runtime.current = null;
      time.playing = false;
      setPlaying(false);
      setStatus('fallback');
      schedule();
    };
    let started = false;
    function viewReady() {
      if (started || !mount) return;
      started = true;
      void import('./cutting-scene').then(({createCuttingScene}) => {
        if (unmounted) return;
        runtime.current = createCuttingScene(mount, onLost);
        runtime.current.choose(selected.current);
        time.autoPlay = !reduced.matches;
        time.playing = time.autoPlay;
        setPlaying(time.playing);
        setStatus('ready');
        schedule();
      }).catch(() => { if (!unmounted) onLost(); });
    }
    wake.current = schedule;
    view.observe(mount);
    reduced.addEventListener('change', pausedByPreference);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      unmounted = true;
      cancelAnimationFrame(animation);
      wake.current = () => {};
      view.disconnect();
      reduced.removeEventListener('change', pausedByPreference);
      document.removeEventListener('visibilitychange', schedule);
      runtime.current?.dispose();
      runtime.current = null;
    };
  }, []);

  useEffect(() => {
    selected.current = lesson.id;
    clock.current.value = 0;
    if (runtime.current) {
      runtime.current.choose(lesson.id);
      clock.current.playing = clock.current.autoPlay;
      setPlaying(clock.current.playing);
    }
    if (timeline.current) timeline.current.value = '0';
    lastStage.current = 'approach';
    setStage('approach');
    wake.current();
  }, [lesson.id]);

  function togglePlayback() {
    const time = clock.current;
    if (time.value === 1) seek(0);
    time.playing = !time.playing;
    time.autoPlay = time.playing;
    setPlaying(time.playing);
    wake.current();
  }

  function seek(value: number, pause = false) {
    if (pause) {
      clock.current.playing = false;
      clock.current.autoPlay = false;
      setPlaying(false);
      wake.current();
    }
    clock.current.value = value;
    const next = cuttingFrame(lesson.id, value).stage;
    lastStage.current = next;
    setStage(next);
    if (timeline.current) timeline.current.value = String(Math.round(value * 1000));
    runtime.current?.draw(value, true);
  }

  return <section className="cutting-stage" aria-label={`${lesson.name} işleme gösterimi`}>
    <div className="cutting-viewport">
      <div ref={host} className="cutting-canvas" tabIndex={status === 'ready' ? 0 : undefined} role="group" aria-label="3B kamera görünümü" aria-description="Kamerayı yön tuşlarıyla döndürebilirsiniz."
        onKeyDown={e => {
          const step = .13;
          switch (e.key) {
            case 'ArrowLeft': runtime.current?.orbit(-step, 0); break;
            case 'ArrowRight': runtime.current?.orbit(step, 0); break;
            case 'ArrowUp': runtime.current?.orbit(0, -step); break;
            case 'ArrowDown': runtime.current?.orbit(0, step); break;
            default: return;
          }
          e.preventDefault();
        }}/>
      {status !== 'ready' && <CuttingFallback id={lesson.id} name={lesson.name}/>}
      <div className="cutting-scene-head">
        <span className="cutting-scene-type"><i/>{status === 'ready' ? '3B İŞLEME GÖSTERİMİ' : status === 'loading' ? '3B GÖSTERİM HAZIRLANIYOR' : 'SABİT İZOMETRİK GÖRÜNÜM'}</span>
        <h3>{lesson.name}</h3>
        <span className="cutting-motion-note">{isLathe(lesson.id) ? 'İş parçası döner' : lesson.id === 'drill' ? 'Matkap eksen boyunca ilerler' : isSideMilling(lesson.id) ? 'Dik takım · yan ağızla omuz işleme' : isHorizontal(lesson.id) ? 'Yatay silindirik takım · geniş üst yüzey' : 'Takım döner, bağlı parça ilerler'}</span>
      </div>
      {status === 'ready' && <div className="cutting-orbit-hint"><Mouse size={14} aria-hidden="true"/> Sürükle ve döndür</div>}
      {status === 'fallback' && <p className="cutting-fallback-note">Bu tarayıcıda 3B gösterim açılamadı.</p>}
    </div>
    <div className="cutting-deck" data-tour="tool-animation">
      <div className="cutting-transport">
        <button type="button" className="cutting-play" disabled={status !== 'ready'} onClick={togglePlayback} aria-label={playing ? 'Animasyonu duraklat' : 'Animasyonu oynat'} aria-pressed={playing}>{playing ? <Pause size={18}/> : <Play size={18}/>}</button>
        <button type="button" disabled={status !== 'ready'} aria-label="Başa dön" title="Başa dön" onClick={() => seek(0)}><RotateCcw size={17}/></button>
        <button type="button" disabled={status !== 'ready'} aria-label="Kamerayı sıfırla" title="Kamerayı sıfırla" onClick={() => runtime.current?.orient()}><Focus size={18}/></button>
      </div>
      <div className="cutting-scrubber">
        <input ref={timeline} type="range" defaultValue={0} min={0} max={1000} step={1} aria-label="İşleme ilerlemesi" disabled={status !== 'ready'} onChange={e => seek(Number(e.currentTarget.value) / 1000, true)}/>
        <div aria-label="İşleme aşamaları" className="cutting-stage-labels">{Object.entries(STAGES).map(([key, label]) => <span key={key} aria-current={key === stage ? 'step' : undefined}>{label}</span>)}</div>
      </div>
      <label className="cutting-speed">Hız<select aria-label="Animasyon hızı" value={speed} disabled={status !== 'ready'} onChange={e => {const next = Number(e.currentTarget.value); clock.current.speed = next; setSpeed(next);}}>
        <option value={0.5}>0,5×</option><option value={1}>1×</option><option value={2}>2×</option>
      </select></label>
    </div>
    <p className="cutting-caption">Eğitim amaçlı gösterim. Ölçüler, kesme hızları ve takım yolları temsilidir.</p>
  </section>;
}
