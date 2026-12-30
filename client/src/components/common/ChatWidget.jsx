import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, Send, Volume2, VolumeX, X } from 'lucide-react';
import { customerApi } from '../../services/apiClient.js';
import botIcon from '../../assets/myra-bot.webp';
import './ChatWidget.css';

const WELCOME = 'Hello! I am Myra from HotelUpWala. How can I help you with your stay today?';
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const NEAR = /near|around me|paas|pass me|नज़दीक|पास/i;

// Asks the browser for the position only when the user wants nearby hotels.
const getCoords = () => new Promise((resolve) => {
  if (!navigator.geolocation) return resolve(undefined);
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
    () => resolve(undefined),
    { timeout: 8000, maximumAge: 300000 },
  );
});

function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = 'en-IN';
  window.speechSynthesis.speak(voice);
}

const SUGGESTIONS = [
  'Hotels near me',
  'Hotels in Noida',
  'Hotels in Delhi',
  'Couple friendly hotels',
  'Cancellation policy',
  'Payment options',
  'Refund status help',
];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const voiceRef = useRef(voiceOn);
  voiceRef.current = voiceOn;

  // Stop the microphone and speech when the widget unmounts.
  useEffect(() => () => { recRef.current?.abort(); window.speechSynthesis?.cancel(); }, []);

  function listen() {
    if (listening) return recRef.current?.stop();
    window.speechSynthesis?.cancel();
    const rec = new Recognition();
    rec.lang = 'en-IN';
    rec.onresult = (e) => {
      setVoiceOn(true);
      voiceRef.current = true;
      send({ preventDefault() {} }, e.results[0][0].transcript);
    };
    rec.onerror = () => setError('Could not hear you. Please allow the microphone or type your message.');
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setError('');
    setListening(true);
    rec.start();
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, busy, error, open]);

  async function send(event, suggestion) {
    event.preventDefault();
    const message = (suggestion || text).trim();
    if (!message || busy) return;

    const history = messages.slice(-10).map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
    setMessages((list) => [...list, { role: 'user', text: message }]);
    setText('');
    setError('');
    setBusy(true);
    try {
      const coords = NEAR.test(message) ? await getCoords() : undefined;
      const { data } = await customerApi.post('/chat', { message, history, coords }, { timeout: 60000 });
      const { reply, hotels } = data.data;
      setMessages((list) => [...list, { role: 'model', text: reply, hotels }]);
      if (voiceRef.current) speak(reply);
    } catch (err) {
      // Drop the unanswered message so the history stays in user/model order.
      setMessages((list) => list.slice(0, -1));
      setText(message);
      setError(err.response?.data?.error?.message || 'Your message was not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="huw-chat-toggle" onClick={() => setOpen(true)} aria-label="Need help? Chat with Myra">
        <span className="huw-chat-toggle-label">Need Help? <b>Chat with Myra</b></span>
        <img src={botIcon} alt="" />
      </button>
    );
  }

  return (
    <section className="huw-chat" aria-label="Chat with Myra">
      <header className="huw-chat-head">
        <img src={botIcon} alt="" />
        <div>
          <strong>Myra</strong>
          <small>HotelUpWala AI assistant</small>
        </div>
        <span className="huw-chat-actions">
          <button
            type="button"
            onClick={() => { window.speechSynthesis?.cancel(); setVoiceOn((v) => !v); }}
            aria-label={voiceOn ? 'Turn voice replies off' : 'Turn voice replies on'}
          >
            {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" onClick={() => { recRef.current?.abort(); window.speechSynthesis?.cancel(); setOpen(false); }} aria-label="Close chat">
            <X size={19} />
          </button>
        </span>
      </header>

      <div className="huw-chat-body" aria-live="polite">
        <p className="huw-chat-msg model">{WELCOME}</p>
        {messages.map((m, i) => (
          <div key={i} className="huw-chat-turn">
            <p className={`huw-chat-msg ${m.role}`}>{m.text}</p>
            {m.hotels?.map((h) => (
              <Link key={h.link} to={h.link} className="huw-chat-hotel">
                {h.image && <img src={h.image} alt="" loading="lazy" />}
                <span>
                  <strong>{h.name}</strong>
                  <small>
                    {h.locality || h.city}
                    {h.pricePerNight ? ` · ₹${Math.round(h.pricePerNight)}/night` : ''}
                  </small>
                </span>
              </Link>
            ))}
          </div>
        ))}
        {busy && (
          <p className="huw-chat-msg model huw-chat-typing" aria-label="Assistant is typing">
            <i /><i /><i />
          </p>
        )}
        {error && <p className="huw-chat-error" role="alert">{error}</p>}
        <div ref={endRef} />
      </div>

      {/* A full grid to start with, then one scrolling row once the chat begins. */}
      <div className={`huw-chat-chips ${messages.length ? '' : 'start'}`}>
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={busy} onClick={(e) => send(e, s)}>{s}</button>
        ))}
      </div>

      <form className="huw-chat-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type your message…"
          maxLength={500}
          aria-label="Message"
        />
        {Recognition && (
          <button type="button" onClick={listen} disabled={busy} className={`mic ${listening ? 'listening' : ''}`} aria-label={listening ? 'Stop listening' : 'Speak'}>
            <Mic size={18} />
          </button>
        )}
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send">
          <Send size={18} />
        </button>
      </form>
      <small className="huw-chat-note">AI answers may be inaccurate. Do not share passwords, OTPs or card details.</small>
    </section>
  );
}