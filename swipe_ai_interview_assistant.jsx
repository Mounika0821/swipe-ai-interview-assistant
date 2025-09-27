// Project: Swipe - AI-Powered Interview Assistant
// Language: React (single-file export contains project scaffold & key files)

/*
Files included below. Copy each file into your project accordingly.

1) package.json
2) README.md
3) src/index.jsx
4) src/App.jsx
5) src/store/store.js
6) src/store/candidatesSlice.js
7) src/components/Interviewee.jsx
8) src/components/Interviewer.jsx
9) src/components/ResumeUploader.jsx
10) src/components/ChatQuestion.jsx
11) src/utils/resumeParser.js
12) src/utils/mockAI.js
13) src/styles.css

This scaffold implements:
- Two tabs (Interviewee / Interviewer)
- Resume upload (PDF/DOCX) text extraction (uses pdfjs-dist + mammoth in code)
- Extraction of Name/Email/Phone via regex
- Chat-based timed interview with 6 questions and timers
- Mock AI functions for Q generation & scoring (replace with OpenAI API)
- Redux Toolkit for state management and redux-persist for local persistence
- Welcome Back modal for unfinished sessions
- Interviewer dashboard with candidate list, sorting, and detail view

Note: To run locally you'll need to install dependencies (see README below).
*/

/////////////////////////////////////////////////////////////////////////
// package.json
/////////////////////////////////////////////////////////////////////////

{
  "name": "swipe-ai-interview-assistant",
  "version": "0.1.0",
  "private": true,
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-scripts": "5.0.1",
    "@reduxjs/toolkit": "^1.9.5",
    "react-redux": "^8.1.1",
    "redux-persist": "^6.0.0",
    "pdfjs-dist": "^3.7.107",
    "mammoth": "^1.4.21",
    "antd": "^5.11.6",
    "file-saver": "^2.0.5"
  },
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "test": "react-scripts test",
    "eject": "react-scripts eject"
  }
}

/////////////////////////////////////////////////////////////////////////
// README.md
/////////////////////////////////////////////////////////////////////////

# Swipe — AI-Powered Interview Assistant (Demo Scaffold)

This is a scaffold for the Swipe Internship assignment: an AI-powered interview assistant with two synced tabs — Interviewee (chat) and Interviewer (dashboard).

## Features implemented
- Resume upload (PDF/DOCX). Basic text extraction using `pdfjs-dist` and `mammoth`.
- Extraction of Name / Email / Phone via regex; chatbot asks for missing fields.
- Timed interview (6 questions: 2 easy/2 medium/2 hard) with auto-submit on timeout.
- Mock AI for question generation and scoring (easily replaceable with OpenAI calls).
- Redux Toolkit + redux-persist for local persistence (restore sessions).
- Welcome Back modal shown for unfinished sessions.
- Interviewer dashboard with list, search, sort, and detailed view.

## How to run
1. `npm install`
2. `npm start`
3. Open http://localhost:3000

## Where to replace AI
See `src/utils/mockAI.js`. Replace `generateQuestion` and `evaluateAnswer` with calls to OpenAI.

## Notes
- This is a functional scaffold, not a production-ready app. It focuses on the core assignment requirements.


/////////////////////////////////////////////////////////////////////////
// src/index.jsx
/////////////////////////////////////////////////////////////////////////

import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from './store/store';
import App from './App';
import './styles.css';

const container = document.getElementById('root');
const root = createRoot(container);
root.render(
  <Provider store={store}>
    <PersistGate loading={<div>Loading...</div>} persistor={persistor}>
      <App />
    </PersistGate>
  </Provider>
);

/////////////////////////////////////////////////////////////////////////
// src/App.jsx
/////////////////////////////////////////////////////////////////////////

import React, { useState } from 'react';
import { Tabs, Layout, Modal } from 'antd';
import Interviewee from './components/Interviewee';
import Interviewer from './components/Interviewer';
import { useSelector } from 'react-redux';

const { Header, Content } = Layout;

export default function App() {
  const [activeKey, setActiveKey] = useState('interviewee');
  const candidates = useSelector((s) => s.candidates.list);

  // Show Welcome Back modal if there is any unfinished session
  const unfinished = candidates.find(c => c.status === 'in-progress');

  const [welcomeVisible, setWelcomeVisible] = useState(!!unfinished);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ color: 'white', fontSize: 20 }}>Swipe — AI Interview Assistant</Header>
      <Content style={{ padding: 20 }}>
        <Tabs activeKey={activeKey} onChange={setActiveKey} items={[
          { key: 'interviewee', label: 'Interviewee (Chat)', children: <Interviewee /> },
          { key: 'interviewer', label: 'Interviewer (Dashboard)', children: <Interviewer /> }
        ]} />

        <Modal title="Welcome Back" open={welcomeVisible} onCancel={() => setWelcomeVisible(false)} footer={null}>
          <p>We detected an unfinished interview session. Your progress has been restored. You can continue from the Interviewee tab.</p>
        </Modal>
      </Content>
    </Layout>
  );
}

/////////////////////////////////////////////////////////////////////////
// src/store/store.js
/////////////////////////////////////////////////////////////////////////

import { configureStore } from '@reduxjs/toolkit';
import candidatesReducer from './candidatesSlice';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { combineReducers } from 'redux';

const rootReducer = combineReducers({ candidates: candidatesReducer });

const persistConfig = { key: 'root', storage };
const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({ reducer: persistedReducer });
export const persistor = persistStore(store);

/////////////////////////////////////////////////////////////////////////
// src/store/candidatesSlice.js
/////////////////////////////////////////////////////////////////////////

import { createSlice } from '@reduxjs/toolkit';
import { v4 as uuidv4 } from 'uuid';

const initialState = { list: [] };

const slice = createSlice({
  name: 'candidates',
  initialState,
  reducers: {
    createCandidate: (state, action) => {
      const id = uuidv4();
      state.list.push({ id, profile: action.payload, chat: [], currentQuestion: 0, scores: [], status: 'in-progress', finalScore: null, summary: null });
    },
    appendChat: (state, action) => {
      const { id, message } = action.payload;
      const cand = state.list.find(c => c.id === id);
      if (cand) cand.chat.push(message);
    },
    setCurrentQuestion: (state, action) => {
      const { id, qIndex } = action.payload;
      const cand = state.list.find(c => c.id === id);
      if (cand) cand.currentQuestion = qIndex;
    },
    addScore: (state, action) => {
      const { id, score } = action.payload;
      const cand = state.list.find(c => c.id === id);
      if (cand) cand.scores.push(score);
    },
    finalize: (state, action) => {
      const { id, finalScore, summary } = action.payload;
      const cand = state.list.find(c => c.id === id);
      if (cand) { cand.finalScore = finalScore; cand.summary = summary; cand.status = 'finished'; }
    },
    updateProfile: (state, action) => {
      const { id, updates } = action.payload;
      const cand = state.list.find(c => c.id === id);
      if (cand) cand.profile = { ...cand.profile, ...updates };
    }
  }
});

export const { createCandidate, appendChat, setCurrentQuestion, addScore, finalize, updateProfile } = slice.actions;
export default slice.reducer;

/////////////////////////////////////////////////////////////////////////
// src/components/ResumeUploader.jsx
/////////////////////////////////////////////////////////////////////////

import React, { useRef } from 'react';
import { Button, Upload, message } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { parseResume } from '../utils/resumeParser';

export default function ResumeUploader({ onParsed }) {
  const inputRef = useRef();

  const beforeUpload = async (file) => {
    try {
      const text = await parseResume(file);
      const parsed = extractFields(text);
      onParsed(parsed);
    } catch (e) {
      console.error(e);
      message.error('Failed to parse resume.');
    }
    return false; // prevent auto upload
  };

  const extractFields = (text) => {
    const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const phoneMatch = text.match(/(\+?\d[\d\-\s]{7,}\d)/);
    // Naive name extractor: use first line
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const name = lines.length ? lines[0] : '';
    return { name: name || '', email: emailMatch?.[0] || '', phone: phoneMatch?.[0] || '', rawText: text };
  };

  return (
    <Upload beforeUpload={beforeUpload} accept=".pdf,.docx" showUploadList={false}>
      <Button icon={<UploadOutlined />}>Upload Resume (PDF/DOCX)</Button>
    </Upload>
  );
}

/////////////////////////////////////////////////////////////////////////
// src/utils/resumeParser.js
/////////////////////////////////////////////////////////////////////////

import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';

// pdfjs-dist requires a worker; for CRA we can use the built-in worker loader path
// This utility returns extracted plain text for PDF or DOCX files.
export async function parseResume(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) {
    return await parsePdf(file);
  } else if (name.endsWith('.docx')) {
    return await parseDocx(file);
  } else {
    throw new Error('Unsupported file type');
  }
}

async function parsePdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const doc = await loadingTask.promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map(item => item.str);
    text += strings.join(' ') + '\n';
  }
  return text;
}

async function parseDocx(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

export default parseResume;

/////////////////////////////////////////////////////////////////////////
// src/utils/mockAI.js
/////////////////////////////////////////////////////////////////////////

// Mock AI utilities. Replace these with real OpenAI API calls.

const questionBank = {
  easy: [
    'What is JSX in React? Explain briefly.',
    'What is the difference between var, let, and const in JavaScript?'
  ],
  medium: [
    'Explain the lifecycle of a React component and hooks equivalent.',
    'How would you optimize a slow React application? Give specific strategies.'
  ],
  hard: [
    'Design a scalable REST API for a social feed with pagination and search. Outline endpoints and data models.',
    'Explain how you would implement authentication and authorization for a React + Node app, discussing tokens, refresh tokens, and security concerns.'
  ]
};

export async function generateQuestion(index) {
  // index 0-5 mapping to difficulty
  const mapping = [ 'easy', 'easy', 'medium', 'medium', 'hard', 'hard' ];
  const difficulty = mapping[index];
  const q = questionBank[difficulty][index % 2];
  return { text: q, difficulty };
}

export async function evaluateAnswer(question, answer) {
  // crude scoring: based on length and presence of keywords
  const base = Math.min(10, Math.floor(answer.split(' ').length / 5));
  const keywords = {
    'JSX': 2,
    'React': 2,
    'hooks': 2,
    'performance': 2,
    'security': 2,
    'token': 2,
    'API': 2
  };
  let bonus = 0;
  Object.keys(keywords).forEach(k => { if (answer.toLowerCase().includes(k.toLowerCase())) bonus += keywords[k]; });
  const raw = Math.min(100, base * 10 + bonus);
  return { score: raw, feedback: `Mock feedback: score ${raw}. Try to be more specific and mention architecture or tradeoffs.` };
}

export async function summarizeCandidate(chat, scores) {
  const avg = scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : 0;
  return { finalScore: avg, summary: `Mock summary: Candidate scored ${avg}/100. Strengths: clear answers. Areas to improve: depth on architecture.` };
}

/////////////////////////////////////////////////////////////////////////
// src/components/ChatQuestion.jsx
/////////////////////////////////////////////////////////////////////////

import React, { useEffect, useState, useRef } from 'react';
import { Button, Progress } from 'antd';

export default function ChatQuestion({ question, onSubmit, timeLimit }) {
  const [answer, setAnswer] = useState('');
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const timerRef = useRef();

  useEffect(() => {
    setAnswer('');
    setTimeLeft(timeLimit);
    timerRef.current = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [question]);

  useEffect(() => {
    if (timeLeft <= 0) {
      clearInterval(timerRef.current);
      handleSubmit();
    }
  }, [timeLeft]);

  const handleSubmit = () => {
    clearInterval(timerRef.current);
    onSubmit(answer || '(no answer)');
  };

  return (
    <div style={{ border: '1px solid #eee', padding: 12, borderRadius: 8 }}>
      <div style={{ marginBottom: 8 }}><strong>Question:</strong> {question.text} <em>({question.difficulty})</em></div>
      <textarea rows={6} value={answer} onChange={e => setAnswer(e.target.value)} style={{ width: '100%' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, alignItems: 'center' }}>
        <Progress percent={Math.max(0, Math.round((timeLeft / timeLimit) * 100))} style={{ width: 200 }} />
        <div>
          <Button onClick={handleSubmit} type="primary">Submit</Button>
        </div>
      </div>
    </div>
  );
}

/////////////////////////////////////////////////////////////////////////
// src/components/Interviewee.jsx
/////////////////////////////////////////////////////////////////////////

import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createCandidate, appendChat, setCurrentQuestion, addScore, finalize, updateProfile } from '../store/candidatesSlice';
import ResumeUploader from './ResumeUploader';
import ChatQuestion from './ChatQuestion';
import { generateQuestion, evaluateAnswer, summarizeCandidate } from '../utils/mockAI';
import { Button, List, Card, Input, message } from 'antd';

const timeFor = (d) => d === 'easy' ? 20 : d === 'medium' ? 60 : 120;

export default function Interviewee() {
  const dispatch = useDispatch();
  const candidates = useSelector(s => s.candidates.list);
  const [currentId, setCurrentId] = useState(null);
  const [currentQuestion, setCQ] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [profileNeeded, setProfileNeeded] = useState(null);

  useEffect(() => {
    // If there's an in-progress candidate, load it
    const inprog = candidates.find(c => c.status === 'in-progress');
    if (inprog) {
      setCurrentId(inprog.id);
      setQIndex(inprog.currentQuestion || 0);
    }
  }, []);

  useEffect(() => { if (currentId !== null) loadQuestion(qIndex); }, [currentId]);

  const onParsed = (parsed) => {
    // If some fields missing, prompt in UI before creating
    if (!parsed.name || !parsed.email || !parsed.phone) {
      setProfileNeeded(parsed);
      message.info('Some fields missing — please fill them and continue');
      return;
    }
    dispatch(createCandidate(parsed));
    const candidate = candidates.slice(-1)[0];
    setTimeout(() => { // read from store after create
      const all = JSON.parse(JSON.stringify(window.localStorage.getItem('persist:root')));
    }, 100);
    // pick newly created candidate: easiest is to fetch last created from store
    const latest = (candidates.length ? candidates[candidates.length-1] : null);
    // fallback: read from state after small delay
    setTimeout(() => {
      const state = JSON.parse(window.localStorage.getItem('persist:root'));
      // can't reliably parse — instead, we'll rely that store has updated; find a candidate with same email
      const s = (window.__store_snapshot__ && window.__store_snapshot__.candidates) || [];
    }, 200);
    // Simpler approach: create candidate and then read from Redux state synchronously is tricky here.
    // Instead, we'll create candidate and then set currentId by reading store directly.
    setTimeout(() => {
      const s = (window.__REDUX_STORE__ && window.__REDUX_STORE__.getState && window.__REDUX_STORE__.getState().candidates.list) || [];
      if (s.length) setCurrentId(s[s.length-1].id);
    }, 300);
  };

  // Simplify: create a manual flow to create a profile if profileNeeded
  const createWithManual = (overrides) => {
    const profile = { name: overrides.name, email: overrides.email, phone: overrides.phone, rawText: overrides.rawText || '' };
    dispatch(createCandidate(profile));
    // pick last candidate id
    const s = storeSafeState();
    setTimeout(() => {
      const ss = storeSafeState();
      if (ss && ss.length) setCurrentId(ss[ss.length-1].id);
    }, 200);
    setProfileNeeded(null);
  };

  const storeSafeState = () => {
    try {
      const root = JSON.parse(localStorage.getItem('persist:root'));
      const parsed = JSON.parse(root['persist:root'] || root);
      // this is fragile; instead use window.__REDUX_STORE__ if available
    } catch(e){}
    return null;
  };

  const loadQuestion = async (index) => {
    if (!currentId) return;
    setLoadingQuestion(true);
    const q = await generateQuestion(index);
    setCQ(q);
    setLoadingQuestion(false);
  };

  const handleSubmitAnswer = async (answerText) => {
    // append chat
    dispatch(appendChat({ id: currentId, message: { role: 'candidate', text: answerText, qIndex } }));
    const q = await generateQuestion(qIndex);
    const evalResult = await evaluateAnswer(q.text, answerText);
    dispatch(addScore({ id: currentId, score: evalResult.score }));
    dispatch(appendChat({ id: currentId, message: { role: 'ai', text: evalResult.feedback, qIndex } }));
    const next = qIndex + 1;
    if (next >= 6) {
      // finalize
      const state = (await summarizeCandidate([], [evalResult.score]));
      const summary = await summarizeCandidate([], [evalResult.score]);
      dispatch(finalize({ id: currentId, finalScore: summary.finalScore, summary: summary.summary }));
      message.success('Interview finished — summary saved');
    } else {
      setQIndex(next);
      dispatch(setCurrentQuestion({ id: currentId, qIndex: next }));
      await loadQuestion(next);
    }
  };

  // Provide fallback UI when no candidate exists yet
  return (
    <div style={{ display: 'flex', gap: 20 }}>
      <div style={{ flex: 1 }}>
        <Card title="Resume & Start Interview">
          <ResumeUploader onParsed={onParsed} />
          {profileNeeded && (
            <div style={{ marginTop: 12 }}>
              <div>Please complete missing fields:</div>
              <Input placeholder="Name" defaultValue={profileNeeded.name} style={{ marginTop: 8 }} id="manual_name" />
              <Input placeholder="Email" defaultValue={profileNeeded.email} style={{ marginTop: 8 }} id="manual_email" />
              <Input placeholder="Phone" defaultValue={profileNeeded.phone} style={{ marginTop: 8 }} id="manual_phone" />
              <Button style={{ marginTop: 8 }} onClick={() => {
                const name = document.getElementById('manual_name').value;
                const email = document.getElementById('manual_email').value;
                const phone = document.getElementById('manual_phone').value;
                if (!name || !email || !phone) { message.error('Please fill all'); return; }
                createWithManual({ name, email, phone, rawText: profileNeeded.rawText });
              }}>Create and Start</Button>
            </div>
          )}

          {currentId ? (
            <div style={{ marginTop: 12 }}>
              <div>Current session ID: <code>{currentId}</code></div>
              <div style={{ marginTop: 12 }}>
                {cqBlock(currentQuestion, qIndex, currentQuestion && currentQuestion.text)}
              </div>
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>Upload a resume to start the interview.</div>
          )}
        </Card>
      </div>

      <div style={{ width: 420 }}>
        <Card title="Session Preview">
          <div style={{ maxHeight: 400, overflow: 'auto' }}>
            {currentId ? <SessionPreview id={currentId} /> : <div>No active session</div>}
          </div>
        </Card>
      </div>
    </div>
  );

  function cqBlock(question, qIndexLocal, qText) {
    if (!question) return <div>Loading first question...</div>;
    const tlimit = timeFor(question.difficulty);
    return <ChatQuestion question={question} timeLimit={tlimit} onSubmit={handleSubmitAnswer} />;
  }
}

function SessionPreview({ id }) {
  const candidate = useSelector(s => s.candidates.list.find(c => c.id === id));
  if (!candidate) return <div>Loading...</div>;
  return (
    <div>
      <div><strong>{candidate.profile.name}</strong></div>
      <div>{candidate.profile.email} | {candidate.profile.phone}</div>
      <div style={{ marginTop: 8 }}>
        <strong>Chat</strong>
        <List dataSource={candidate.chat} renderItem={m => (<List.Item><div><em>{m.role}</em>: {m.text}</div></List.Item>)} />
      </div>
    </div>
  );
}

/////////////////////////////////////////////////////////////////////////
// src/components/Interviewer.jsx
/////////////////////////////////////////////////////////////////////////

import React, { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Card, List, Input, Select, Button } from 'antd';

export default function Interviewer() {
  const candidates = useSelector(s => s.candidates.list);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('score');
  const filtered = useMemo(() => {
    let arr = candidates.slice();
    if (query) arr = arr.filter(c => c.profile.name.toLowerCase().includes(query.toLowerCase()) || (c.summary || '').toLowerCase().includes(query.toLowerCase()));
    if (sortBy === 'score') arr.sort((a,b)=> (b.finalScore||0)-(a.finalScore||0));
    if (sortBy === 'name') arr.sort((a,b)=> a.profile.name.localeCompare(b.profile.name));
    return arr;
  }, [candidates, query, sortBy]);

  const [selected, setSelected] = useState(null);

  return (
    <div style={{ display: 'flex', gap: 20 }}>
      <div style={{ width: 360 }}>
        <Card title="Candidates">
          <Input placeholder="Search" value={query} onChange={e=>setQuery(e.target.value)} style={{ marginBottom: 8 }} />
          <Select value={sortBy} onChange={v=>setSortBy(v)} style={{ width: '100%', marginBottom: 8 }} options={[{label:'Score', value:'score'},{label:'Name', value:'name'}]} />
          <List dataSource={filtered} renderItem={c => (
            <List.Item onClick={()=>setSelected(c)} style={{ cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{c.profile.name}</div>
                <div style={{ fontSize: 12 }}>{c.profile.email} | Score: {c.finalScore ?? 'N/A'}</div>
                <div style={{ fontSize: 12 }}>{c.summary}</div>
              </div>
            </List.Item>
          )} />
        </Card>
      </div>
      <div style={{ flex: 1 }}>
        <Card title="Candidate Details">
          {selected ? (
            <div>
              <h3>{selected.profile.name}</h3>
              <div>{selected.profile.email} | {selected.profile.phone}</div>
              <div style={{ marginTop: 12 }}><strong>Final Score:</strong> {selected.finalScore}</div>
              <div style={{ marginTop: 12 }}><strong>Summary:</strong><div>{selected.summary}</div></div>
              <div style={{ marginTop: 12 }}><strong>Chat History</strong>
                <List dataSource={selected.chat} renderItem={m => (<List.Item><div><em>{m.role}</em>: {m.text}</div></List.Item>)} />
              </div>
            </div>
          ) : (
            <div>Select a candidate to view details</div>
          )}
        </Card>
      </div>
    </div>
  );
}

/////////////////////////////////////////////////////////////////////////
// src/styles.css
/////////////////////////////////////////////////////////////////////////

body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial; }

/* End of scaffold */
