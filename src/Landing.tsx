import { useEffect, useRef, useState } from 'react';
import './landing.css';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

export default function Landing() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [instructions, setInstructions] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  useEffect(() => {
    const sections = document.querySelectorAll('.landing-section, .feature-story, .feature-strip');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); } });
    }, { threshold: 0.12 });
    sections.forEach(section => { section.classList.add('reveal'); observer.observe(section); });
    return () => { observer.disconnect(); sections.forEach(section => section.classList.remove('reveal')); };
  }, []);
  useEffect(() => {
    const ready = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const installed = () => { setPrompt(null); setInstructions(false); dialog.current?.close(); };
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', installed);
    return () => { window.removeEventListener('beforeinstallprompt', ready); window.removeEventListener('appinstalled', installed); };
  }, []);
  useEffect(() => { if (instructions) dialog.current?.showModal(); }, [instructions]);
  async function download() {
    if (prompt) {
      try { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }
      catch { setInstructions(true); }
    } else setInstructions(true);
  }
  const downloadButton = <button className="download" onClick={() => void download()}>Download</button>;
  return <div className={`landing ${motionPaused ? 'motion-paused' : ''}`}>
    <div className="landing-top">
      <header className="landing-nav"><a className="brand" href="#"><img src="/emberfit-icon.svg" alt="" width="40" height="40"/><span>emberfit</span></a><nav aria-label="Website"><a href="#features">Features</a><a href="#how">How it works</a><a href="#questions">Questions</a>{downloadButton}</nav></header>
      <main>
        <section className="landing-hero">
          <div className="hero-copy"><p className="eyebrow">A LITTLE MORE EVERY DAY</p><h1>Your fitness.<br/>All fired up.</h1><p className="intro">Lift a little stronger. Drink a little more. Fuel your next session. Keep it all together with EmberFit.</p><div className="hero-actions">{downloadButton}<a href="/?app">Open the app</a></div><p className="install-note">Add EmberFit to your home screen.</p></div>
          <div className="hero-visual" onPointerMove={event => {
            if (event.pointerType !== 'mouse' || motionPaused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const rect = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty('--tilt-y', `${(event.clientX - rect.left - rect.width / 2) / rect.width * 16}deg`);
            event.currentTarget.style.setProperty('--tilt-x', `${-(event.clientY - rect.top - rect.height / 2) / rect.height * 10}deg`);
          }} onPointerLeave={event => { event.currentTarget.style.setProperty('--tilt-x', '0deg'); event.currentTarget.style.setProperty('--tilt-y', '0deg'); }}>
          <div className="orbit-scene" aria-hidden="true"><div className="orbit-glow"/><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-sphere sphere-one"/><div className="orbit-sphere sphere-two"/><span className="orbit-spark spark-one"/><span className="orbit-spark spark-two"/></div>
          <div className="floating-note note-one">🔥 Your next personal best.</div><div className="phone-depth"><div className="phone"><img src="/screenshots/today-user.png" alt="EmberFit Today screen with energy orb, daily goals and activity feed" width="1206" height="2622"/></div></div><div className="floating-note note-two">💧 One sip closer.</div></div>
        </section>
        <div className="feature-strip"><div><strong>Lift with purpose</strong><span>SETS, REPS & WEIGHTS</span></div><div><strong>Keep your spark</strong><span>MEET YOUR EMBER</span></div><div><strong>Fuel your day</strong><span>MEALS & YOUR PANTRY</span></div><div><strong>Make it a habit</strong><span>DAILY WATER GOALS</span></div></div>
      </main>
    </div>
    <section className="landing-section opening" id="features"><p className="eyebrow">ONE PLACE FOR YOUR DAILY EFFORT</p><h2>Small actions.<br/>A stronger you.</h2><p>From your first set to your last sip, see your day come together. Your energy orb fills as you log workouts, meals and water.</p></section>
    {[
      {image:'workouts-user', label:'YOUR TIME AT THE GYM', title:'Every set has a story.', text:'Track exercises, weights and reps. Start a live workout, use the rest countdown and compare your effort with a previous session using Ghost Lift.', accent:'pink'},
      {image:'today-user', label:'A SIP IN THE RIGHT DIRECTION', title:'Stay on top of your water.', text:'Log a quick drink, watch your daily progress and find every sip in your history. Pacing windows help you follow your goal throughout the day.', accent:'blue'},
      {image:'nutrition-user', label:'GOOD FUEL. LESS GUESSWORK.', title:'From your pantry to your plate.', text:'Log meals and keep an eye on calories and macros. Organize your pantry, track what is running low and build your shopping list.', accent:'green'},
    ].map((feature,index)=><section className={'feature-story '+feature.accent+(index%2?' reverse':'')} key={feature.image}><div className="story-picture"><div className="story-orbit" aria-hidden="true"/><div className="phone"><img loading="lazy" src={'/screenshots/'+feature.image+'.png'} alt={feature.image === 'today-user' ? 'EmberFit dashboard showing the daily water goal' : 'EmberFit '+feature.title} width="1206" height="2622"/></div></div><div className="story-copy"><p className="eyebrow">{feature.label}</p><h2>{feature.title}</h2><p>{feature.text}</p><a href="/?app">Explore EmberFit</a></div></section>)}
    <section className="landing-section momentum-story"><div className="momentum-art" aria-hidden="true"><div className="momentum-ring"/>{[32,58,43,78,60,92,72].map((height,index)=><i key={index} style={{ height: `${height}%`, animationDelay: `${index * -.45}s` }}/>)}</div><div><p className="eyebrow">THE LITTLE THINGS ADD UP</p><h2>See your momentum.</h2><p>Build a calmer routine. Log bedtime and wake time, explore your last 7 or 30 days, and follow your personal sleep goal.</p><a href="/?app">Find your rhythm <span aria-hidden="true">↗</span></a><p className="momentum-note">Tap bedtime, review when you wake, or add sleep manually. Your bedtime stays saved when you close the app.</p></div></section>
    <section className="landing-section setup" id="how"><p className="eyebrow">READY WHEN YOU ARE</p><h2>Your home screen.<br/>Your daily ritual.</h2><div className="setup-grid"><div><h3>Download</h3><p>Tap Download and add EmberFit as an app. On iPhone, follow the Add to Home Screen instructions.</p></div><div><h3>Make it yours</h3><p>Set your goals and build a routine around your training, food and water.</p></div><div><h3>Keep showing up</h3><p>Open EmberFit from your home screen. Your saved entries stay on your device.</p></div></div>{downloadButton}</section>
    <section className="landing-section questions" id="questions"><h2>A few good questions.</h2>{[
      ['How do I install it on my iPhone?','Open this website in Safari, tap Share, choose Add to Home Screen, then tap Add. Keep Open as Web App enabled if that option appears.'],
      ['Can I use it in my browser?','Yes. Choose Open the app to start using EmberFit in your browser.'],
      ['Where is my fitness data saved?','EmberFit saves entries locally in your browser on this device. Use Export JSON in Account & Goals to keep a backup. Clearing website data removes local entries.'],
      ['Does it work offline?','After the app has loaded and cached, you can use its local logging features offline.'],
      ['What can I track?','Workouts, sets, reps, weights, water, meals and pantry supplies. You can also follow your goals and review your logged sessions.'],
    ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
    <footer><a className="brand" href="#"><img src="/emberfit-icon.svg" alt="" width="40" height="40"/><span>emberfit</span></a><h2>Start your next good habit.</h2>{downloadButton}<a href="/?app">Open the app</a><button className="motion-toggle" aria-pressed={motionPaused} onClick={() => setMotionPaused(value => !value)}>{motionPaused ? 'Resume animations' : 'Pause animations'}</button><p>EmberFit · Workouts, water and fuel.</p></footer>
    <dialog ref={dialog} onCancel={()=>setInstructions(false)} onClose={()=>setInstructions(false)} className="install-dialog"><button className="dialog-close" aria-label="Close install instructions" onClick={()=>{dialog.current?.close();setInstructions(false)}}>×</button><p className="eyebrow">EMBERFIT, ON YOUR HOME SCREEN</p><h2>Add to Home Screen</h2>{ios ? <ol><li>Open this page in Safari.</li><li>Tap <strong>Share</strong> in the browser toolbar or menu.</li><li>Choose <strong>Add to Home Screen</strong>.</li><li>Keep <strong>Open as Web App</strong> enabled, then tap <strong>Add</strong>.</li></ol> : <p>Open your browser menu and choose <strong>Install EmberFit</strong>, <strong>Install app</strong> or <strong>Add to Home Screen</strong>. If your browser doesn’t offer installation, open this site in Chrome or Edge.</p>}<button className="download" onClick={() => { dialog.current?.close(); setInstructions(false); }}>Got it</button></dialog>
  </div>;
}
