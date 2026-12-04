import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const initial = { users: [], queue: [], chat: [], desktop: { screen: 'desktop', note: 'Witaj w PollabVM! To wspólna przestrzeń demonstracyjna.' } };
const icons = { desktop: '⌂', browser: '◎', notes: '▤' };

function App() {
  const [state, setState] = useState(initial);
  const [connected, setConnected] = useState(false);
  const [id, setId] = useState(null);
  const [name, setName] = useState(() => localStorage.getItem('pollabvm-name') || `Gość${Math.floor(100 + Math.random() * 900)}`);
  const [draft, setDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [nicknameDraft, setNicknameDraft] = useState(name);
  const socketRef = useRef(null);
  const chatEnd = useRef(null);

  useEffect(() => {
    let retry;
    let socket;
    let alive = true;
    const connect = () => {
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${protocol}//${location.host}/ws`);
      socketRef.current = socket;
      socket.onopen = () => { if (alive) setConnected(true); };
      socket.onclose = () => { if (alive) { setConnected(false); retry = setTimeout(connect, 1800); } };
      socket.onerror = () => socket.close();
      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'welcome') {
          setId(data.id);
          setState(data.state);
          socket.send(JSON.stringify({ type: 'hello', name }));
        } else if (data.type === 'state') setState(data.state);
      };
    };
    connect();
    return () => { alive = false; clearTimeout(retry); socket?.close(); };
  }, []);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [state.chat]);
  const send = (payload) => { if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(payload)); };
  const myPosition = useMemo(() => state.queue.findIndex((person) => person.id === id), [state.queue, id]);
  const hasControl = myPosition === 0;
  const screen = state.desktop?.screen || 'desktop';

  function saveName(event) {
    event.preventDefault();
    const next = nicknameDraft.trim().slice(0, 24) || 'Gość';
    setName(next);
    localStorage.setItem('pollabvm-name', next);
    send({ type: 'hello', name: next });
  }
  function submitChat(event) {
    event.preventDefault();
    if (!draft.trim()) return;
    send({ type: 'chat', text: draft });
    setDraft('');
  }
  function control(action, extra = {}) { if (hasControl) send({ type: 'action', action, ...extra }); }

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#home" aria-label="PollabVM strona główna"><span className="brand-mark">P</span><span>pollab<span className="brand-light">vm</span></span></a>
      <div className="top-meta"><span className={`connection-dot ${connected ? 'online' : ''}`} />{connected ? 'Połączono' : 'Łączenie…'}<span className="top-divider" /> <span className="online-count">{state.users.length} online</span></div>
      <a className="github-link" href="https://github.com/zszyda12-oss/PollabVM" target="_blank" rel="noreferrer">GitHub <span>↗</span></a>
    </header>

    <section className="intro" id="home">
      <div><div className="eyebrow"><span className="live-pulse" /> WSPÓLNA PRZESTRZEŃ DEMO</div><h1>Jeden pulpit.<br /><span>Wszyscy razem.</span></h1><p>Dołącz do kolejki, przejmij sterowanie i baw się ze społecznością.</p></div>
      <div className="session-card"><div className="session-icon">▣</div><div><strong>Pulpit publiczny</strong><small>Sesja na żywo · demonstracja</small></div><span className="session-badge">AKTYWNY</span></div>
    </section>

    <section className="workspace">
      <div className="main-column">
        <div className="screen-heading"><div><span className="section-label">WSPÓLNY EKRAN</span><h2>Maszyna demonstracyjna</h2></div><div className="screen-status"><span className="connection-dot online" />{hasControl ? 'Twoja kolej' : state.queue.length ? `W kolejce: ${state.queue.length}` : 'Oczekuje na uczestnika'}</div></div>
        <div className="vm-frame">
          <div className="vm-topline"><div className="window-dots"><i /><i /><i /></div><span>pollabvm-demo.local</span><span className="vm-lock">◇ Bezpieczna symulacja</span></div>
          <div className={`desktop-screen ${screen === 'browser' ? 'browser-screen' : ''}`}>
            <div className="desktop-wallpaper" />
            {screen === 'desktop' && <><div className="desktop-icons"><button onClick={() => control('browser')}><span className="desktop-icon browser-icon">◎</span>Internet</button><button onClick={() => control('notes')}><span className="desktop-icon note-icon">▤</span>Notatki</button></div><div className="welcome-widget"><span className="widget-spark">✦</span><div><strong>Witaj w wspólnym pulpicie</strong><p>{state.desktop?.note}</p></div></div></>}
            {screen === 'browser' && <div className="fake-browser"><div className="browser-bar"><button onClick={() => control('desktop')} aria-label="Wróć">←</button><span>https://pollabvm.demo/start</span><span>⋮</span></div><div className="browser-content"><div className="browser-logo">P</div><h3>Wspólna przestrzeń</h3><p>To bezpieczna symulacja przeglądarki — nie łączy się z zewnętrznymi stronami.</p><button className="back-button" onClick={() => control('desktop')}>Wróć na pulpit</button></div></div>}
            {screen === 'notes' && <div className="notes-window"><div className="notes-title"><span>▤ Notatki</span><button onClick={() => control('desktop')}>×</button></div><p>Wspólna notatka — wszyscy widzą zmiany.</p><textarea value={noteDraft || state.desktop?.note || ''} maxLength={240} placeholder="Napisz coś miłego…" onChange={(e) => setNoteDraft(e.target.value)} disabled={!hasControl} /><button className="save-note" disabled={!hasControl} onClick={() => { control('write_note', { value: noteDraft }); setNoteDraft(''); }}>Zapisz notatkę</button></div>}
            <div className="desktop-taskbar"><button onClick={() => control('desktop')} aria-label="Pulpit">⊞</button><span>PollabOS Demo</span><span className="taskbar-time">{new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</span></div>
          </div>
          <div className="vm-footer"><span><span className="connection-dot online" />Środowisko demonstracyjne</span><span>Brak dostępu do systemu operacyjnego i terminala</span></div>
        </div>
        <div className="control-strip"><div className="turn-info"><span className="turn-avatar">{state.queue[0]?.name?.[0]?.toUpperCase() || '✦'}</span><div><strong>{state.queue[0] ? `${state.queue[0].name} steruje` : 'Pulpit jest wolny'}</strong><small>{hasControl ? 'To Twoja kolej — korzystaj z przycisków na ekranie' : myPosition > 0 ? `Twoje miejsce w kolejce: ${myPosition + 1}` : 'Dołącz do kolejki, aby sterować pulpitem'}</small></div></div>{myPosition < 0 ? <button className="primary-button" onClick={() => send({ type: 'queue_join' })}>Dołącz do kolejki <span>→</span></button> : <button className="secondary-button" onClick={() => send({ type: 'queue_leave' })}>Opuść kolejkę</button>}</div>
        <div className="safety-note"><span>ⓘ</span> Wersja demonstracyjna: pulpit jest symulowany, bez prawdziwego systemu, plików ani wykonywania poleceń.</div>
      </div>

      <aside className="sidebar">
        <div className="side-card queue-card"><div className="side-heading"><div><span className="section-label">NA ŻYWO</span><h3>Kolejka</h3></div><span className="count-pill">{state.queue.length}</span></div>{state.queue.length ? <div className="queue-list">{state.queue.map((person, index) => <div className={`queue-person ${index === 0 ? 'current' : ''}`} key={person.id}><span className="person-avatar">{person.name[0]?.toUpperCase()}</span><div><strong>{person.name}{person.id === id ? ' (Ty)' : ''}</strong><small>{index === 0 ? 'Teraz steruje' : `Miejsce ${index + 1}`}</small></div><span className="queue-number">{String(index + 1).padStart(2, '0')}</span></div>)}</div> : <div className="empty-queue"><span>☝</span><p>Kolejka jest pusta.<br />Kto pierwszy, ten steruje!</p></div>}<div className="online-line"><span className="connection-dot online" />{state.users.length} {state.users.length === 1 ? 'osoba' : 'osób'} online</div></div>
        <div className="side-card chat-card"><div className="side-heading"><div><span className="section-label">POGADAJMY</span><h3>Czat</h3></div><span className="chat-live">● LIVE</span></div><div className="chat-messages">{state.chat.length ? state.chat.map((message) => <div className="chat-message" key={message.id}><div className="message-meta"><strong>{message.name}</strong><time>{new Date(message.at).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</time></div><p>{message.text}</p></div>) : <div className="chat-empty"><span>✦</span><p>Przywitaj się z innymi!</p></div>}<div ref={chatEnd} /></div><form className="chat-form" onSubmit={submitChat}><input aria-label="Wiadomość na czacie" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Napisz wiadomość…" maxLength={300} /><button aria-label="Wyślij wiadomość" disabled={!draft.trim()}>↑</button></form></div>
        <form className="side-card identity-card" onSubmit={saveName}><span className="section-label">TWÓJ PROFIL</span><div className="identity-row"><span className="person-avatar self-avatar">{name[0]?.toUpperCase()}</span><input aria-label="Twoja nazwa" value={nicknameDraft} maxLength={24} onChange={(e) => setNicknameDraft(e.target.value)} /><button type="submit" aria-label="Zapisz nazwę">✓</button></div><small>Nazwa jest widoczna dla innych.</small></form>
      </aside>
    </section>
    <footer><span>PollabVM <span className="footer-muted">· projekt społecznościowy</span></span><span>Stworzono do wspólnej zabawy <span className="heart">♥</span></span></footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
