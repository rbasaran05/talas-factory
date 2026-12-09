'use client';
import {useRef, useState} from 'react';
import {Play} from 'lucide-react';
import {recordTerm} from '../lib/record-filters';
import {TOOL_LESSONS, type ToolLesson} from '../lib/tool-education';
import WorkModal from './work-modal';
import {CuttingViewer} from './cutting-viewer';

export default function ToolEducation() {
  const [family, setFamily] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [activeId, setActiveId] = useState('endmill');
  const [details, setDetails] = useState<ToolLesson | null>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const rows = TOOL_LESSONS.filter(lesson =>
    (!family || lesson.family === family) &&
    recordTerm([lesson.name, lesson.purpose, lesson.geometry, lesson.selection].join(' ')).includes(q)
  );
  const active = rows.find(lesson => lesson.id === activeId) ?? rows[0];

  return <section className="tool-school">
    <div className="section-head">
      <div>
        <span className="eyebrow">BİLGİHANE · TAKIMI TANI</span>
        <h2>Hareketi gör, doğru aileyi seç</h2>
        <p>Takımın iş parçasına nasıl girdiğini, talaşı nereden kaldırdığını ve oluşan yüzeyi incele.</p>
      </div>
    </div>
    <div data-tour="tool-filter" className="cutting-filters">
      <div role="group" aria-label="Takım ailesi" className="cutting-families">
        {['', 'Torna', 'Freze', 'Delik'].map(item => <button type="button" key={item} aria-pressed={item === family} onClick={() => setFamily(item)}>{item || 'Tüm aileler'}</button>)}
      </div>
      <form className="tool-school-search" onSubmit={e=>{e.preventDefault();setQ(recordTerm(search));}}><label>İşlem / geometri / malzeme<input maxLength={200} value={search} onChange={e => setSearch(e.target.value)} placeholder="Örn. alüminyum, radyüs, kanal"/></label><button type="submit" className="button secondary">Ara</button></form>
    </div>
    {active && <>
      <label className="cutting-picker">Gösterilen işlem<select value={active.id} onChange={e => setActiveId(e.target.value)}>{rows.map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.name}</option>)}</select></label>
      <div ref={viewer}><CuttingViewer lesson={active}/></div>
    </>}
    <div className="easy-card-grid cutting-lessons">
      {rows.map(lesson => <article className="panel tool-lesson" key={lesson.id}>
        <div>
          <span className="stage-pill">{lesson.family}{lesson.mode && ` · ${lesson.mode}`}</span>
          <h3>{lesson.name}</h3>
          <p>{lesson.purpose}</p>
          <div className="cutting-lesson-actions">
            <button type="button" className="button secondary" aria-pressed={active?.id === lesson.id} onClick={() => {
              setActiveId(lesson.id);
              viewer.current?.scrollIntoView({block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
            }}><Play size={14} aria-hidden="true"/> Gösterimi aç</button>
            <button type="button" className="button secondary" onClick={() => setDetails(lesson)}>Geometri ve seçim detayları</button>
          </div>
        </div>
      </article>)}
    </div>
    {!rows.length && <p>Bu filtreyle takım ailesi bulunamadı.</p>}
    {details && <WorkModal title={details.name} onClose={() => setDetails(null)}>
      <dl>{[['İşlem', details.purpose], ['Geometri', details.geometry], ['Malzemeye göre seçim', details.selection], ['Dikkat', details.caution]].map(([heading, value]) => <div key={heading}><dt>{heading}</dt><dd>{value}</dd></div>)}</dl>
      <p>Vc, ilerleme, paso ve soğutma değerleri üreticinin kalite, çap ve bağlama koşullarına özel kataloğundan doğrulanmalıdır.</p>
    </WorkModal>}
  </section>;
}
