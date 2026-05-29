import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bot,
  Check,
  ChevronRight,
  Dumbbell,
  History,
  List,
  MessageCircle,
  Settings,
  Timer,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import './styles.css';

const PROFILE_KEY = 'tempolift.profile';
const PLAN_KEY = 'tempolift.plan';

const defaultProfile = {
  name: '',
  goal: 'Get stronger without messing up sport performance',
  sportMix: ['Rollerblading', 'Volleyball', 'Sprinting'],
  gymDays: 2,
  sessionLength: 45,
  experience: 'Intermediate',
  soreness: 3,
  sleep: 7,
  equipment: ['Barbell', 'Dumbbells', 'Cable', 'Pull-up bar'],
  constraints: 'Keep legs fresh for sprinting and volleyball jumps.',
};

const sportOptions = ['Rollerblading', 'Volleyball', 'Sprinting', 'Cycling', 'Football', 'Basketball'];
const equipmentOptions = ['Barbell', 'Dumbbells', 'Cable', 'Machines', 'Kettlebells', 'Pull-up bar', 'Bands'];

const baseWorkout = [
  { move: 'Trap bar deadlift', dose: '4 x 4', note: 'Explosive reps, no grinding' },
  { move: 'Bulgarian split squat', dose: '3 x 6', note: 'Slow down, drive up' },
  { move: 'Nordic hamstring curl', dose: '3 x 4', note: 'Sprint-proof the hamstrings' },
  { move: 'Standing calf raise', dose: '3 x 12', note: 'Pause at the top' },
];

function load(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveSupabaseProfile(profile, plan) {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return Promise.resolve({ skipped: true });

  return fetch(`${url}/rest/v1/training_profiles`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({
      id: 'local-device',
      profile,
      plan,
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => ({ skipped: true }));
}

async function askCoach(profile, question, setLoading) {
  setLoading(true);
  try {
    const response = await fetch('/api/trainer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, question }),
    });
    if (!response.ok) throw new Error('AI unavailable');
    const data = await response.json();
    return data.answer;
  } catch {
    return 'Gemini is not connected yet. Local coach rule: keep heavy lower-body strength at least 48 hours from max sprinting or heavy jumping, and cap sets at RPE 7 when sport quality matters tomorrow.';
  } finally {
    setLoading(false);
  }
}

function makePlan(profile) {
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({ day, label: 'Rest' }));
  const indexes = profile.gymDays === 1 ? [2] : profile.gymDays === 2 ? [1, 4] : [1, 3, 5, 6];

  indexes.slice(0, profile.gymDays).forEach((index) => {
    if (week[index]) week[index].label = 'Gym';
  });

  const sportContext = profile.sportMix.join(' / ');

  return {
    focus: profile.gymDays > 2 ? 'Full body strength density' : 'Lower body power & control',
    summary: `${profile.gymDays} gym day${profile.gymDays > 1 ? 's' : ''} per week, ${profile.sessionLength} minutes each. Exercise choices are tuned around ${sportContext}.`,
    workout: baseWorkout,
    week,
    recovery: 'Space lower-body lifts by 48h. If sprinting or volleyball feels sharp tomorrow, lift lighter and leave more reps in reserve.',
  };
}

function ToggleGroup({ options, value, onChange }) {
  function toggle(item) {
    onChange(value.includes(item) ? value.filter((x) => x !== item) : [...value, item]);
  }

  return (
    <div className="chips">
      {options.map((item) => (
        <button className={value.includes(item) ? 'chip active' : 'chip'} key={item} onClick={() => toggle(item)}>
          {item}
        </button>
      ))}
    </div>
  );
}

function Onboarding({ profile, setProfile, onDone }) {
  return (
    <main className="onboarding shell">
      <section className="introPanel">
        <div className="brandRow"><span className="logoMark">TL</span><span>TempoLift</span></div>
        <h1>Strength training that fits around the sports you already do.</h1>
        <p>Simple lifting plans, customized by your goals, equipment, schedule, and sport demands.</p>
      </section>

      <section className="formStack">
        <label>Name<input value={profile.name} placeholder="Jide" onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
        <label>Strength goal<textarea value={profile.goal} onChange={(e) => setProfile({ ...profile, goal: e.target.value })} /></label>
        <div><span className="fieldLabel">Sports to account for</span><ToggleGroup options={sportOptions} value={profile.sportMix} onChange={(sportMix) => setProfile({ ...profile, sportMix })} /></div>
        <div className="grid2">
          <label>Gym days/week<input type="number" min="1" max="4" value={profile.gymDays} onChange={(e) => setProfile({ ...profile, gymDays: Number(e.target.value) })} /></label>
          <label>Minutes/session<input type="number" min="25" max="75" value={profile.sessionLength} onChange={(e) => setProfile({ ...profile, sessionLength: Number(e.target.value) })} /></label>
        </div>
        <label>Strength experience<select value={profile.experience} onChange={(e) => setProfile({ ...profile, experience: e.target.value })}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
        <div><span className="fieldLabel">Equipment</span><ToggleGroup options={equipmentOptions} value={profile.equipment} onChange={(equipment) => setProfile({ ...profile, equipment })} /></div>
        <label>Anything to protect?<textarea value={profile.constraints} onChange={(e) => setProfile({ ...profile, constraints: e.target.value })} /></label>
        <button className="primary" onClick={onDone}>Build strength plan <ChevronRight size={18} /></button>
      </section>
    </main>
  );
}

function Dashboard({ profile, plan, onEdit }) {
  const [question, setQuestion] = useState('Can I lift heavy if I sprint tomorrow?');
  const [answer, setAnswer] = useState(plan.recovery);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = await askCoach(profile, question, setLoading);
    setAnswer(next);
  }

  return (
    <main className="app shell">
      <header className="topbar">
        <h1>TempoLift</h1>
        <button className="iconButton" onClick={onEdit} aria-label="Edit profile"><Settings size={19} /></button>
      </header>

      <p className="tailored">Strength plan tailored around {profile.sportMix.join(' / ')}</p>

      <section className="nextBlock heroLift">
        <div className="sessionHead">
          <div><span className="limeDot" /><h2>Next strength session</h2></div>
          <b>{profile.sessionLength} min</b>
        </div>
        <p className="sessionSummary">{plan.summary}</p>
        <div className="liftList">
          {plan.workout.map((item) => (
            <div className="liftRow" key={item.move}>
              <div><strong>{item.move}</strong><span>{item.note}</span></div>
              <b>{item.dose}</b>
            </div>
          ))}
        </div>
        <p className="focusLine">Focus: strength <span /> power <i /> tendon resilience</p>
      </section>

      <section className="rhythmBlock">
        <div className="sectionTitle"><Dumbbell size={17} /><h3>Weekly lifting rhythm</h3><small>{profile.gymDays} gym days</small></div>
        <div className="weekRail">
          {plan.week.map((day) => <div className={day.label === 'Gym' ? 'weekDay gym' : 'weekDay'} key={day.day}><span>{day.day}</span><strong>{day.label}</strong></div>)}
        </div>
        <p><Check size={15} />{plan.recovery}</p>
      </section>

      <section className="coachBlock">
        <div className="sectionTitle"><Bot size={17} /><h3>AI coach</h3><small>Gemini-ready</small></div>
        <div className="promptRow"><input value={question} onChange={(e) => setQuestion(e.target.value)} /><button onClick={submit} disabled={loading}>{loading ? <Timer size={16} /> : <MessageCircle size={16} />}</button></div>
        <p className="coachAnswer">{answer}</p>
      </section>

      <nav className="tabbar">
        <button className="active"><Dumbbell size={19} />Plan</button>
        <button><List size={19} />Moves</button>
        <button><TrendingUp size={19} />Progress</button>
        <button><History size={19} />Log</button>
        <button onClick={onEdit}><UserRound size={19} />You</button>
      </nav>
    </main>
  );
}

function App() {
  const [profile, setProfile] = useState(() => load(PROFILE_KEY, defaultProfile));
  const [onboarded, setOnboarded] = useState(() => Boolean(localStorage.getItem(PROFILE_KEY)));
  const plan = useMemo(() => makePlan(profile), [profile]);

  useEffect(() => {
    if (onboarded) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
      saveSupabaseProfile(profile, plan);
    }
  }, [profile, plan, onboarded]);

  if (!onboarded) {
    return <Onboarding profile={profile} setProfile={setProfile} onDone={() => setOnboarded(true)} />;
  }

  return <Dashboard profile={profile} plan={plan} onEdit={() => setOnboarded(false)} />;
}

createRoot(document.getElementById('root')).render(<App />);
