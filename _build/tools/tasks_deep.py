#!/usr/bin/env python3
"""Solves every "Try this" task of The Deep End (D1 to D7) and checks three things: nothing is ticked at the start, near misses don't count,
and the solution ticks. Run it after changing one of those simulations. Needs the browser service; about two minutes for all.
  python _build/tools/tasks_deep.py [chapter …]
A solution is the JavaScript a reader's hands would do. In it: b the bench, btn("label") presses a button, key(canvas, "ArrowLeft") a key,
step() waits for a redraw, d("task") asks whether a task is ticked, and no("task") says that it must still be open at this point."""
import pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); from b import send

NIGHT = "btn('Run a night with the loop')"
T = {
"colearning": {
  "rotate": [("learn", "b.ctl.on.set(false);for(let i=0;i<4;i++)await reach();b.ctl.on.set(true);await reach();no('learn');for(let i=0;i<16;i++)await reach()"), ("after", "b.ctl.on.set(false);await reach()"),
             ("both", "b.ctl.dec.set(true);b.ctl.on.set(true);for(let i=0;i<12;i++)await reach()")],
  "chase": [("dance", "b.ctl.K.set('1');b.ctl.b.set(.7);b.ctl.c.set(1)"), ("land", "b.ctl.K.set('20');b.ctl.b.set(.1);b.ctl.c.set(.9);await step();no('land');b.ctl.c.set(.3)"),
            ("share", "b.ctl.K.set('5');b.ctl.b.set(.2);b.ctl.c.set(.25);await step();no('share');b.ctl.b.set(.03);b.ctl.c.set(.6)"), ("night", "no('night');b.ctl.night.set(true)")],
  "offmanifold": [("match", "b.ctl.turn.set(40);b.ctl.tilt.set(0);b.ctl.when.set('day');b.skip(2);await step();no('match');b.ctl.turn.set(0);b.ctl.tilt.set(60);b.skip(1)"), ("lost", "b.ctl.tilt.set(90);b.skip(1)"), ("weeks", "b.ctl.when.set('weeks');b.skip(2)")]},
"speech": {
  "phones": [("pair", "for(let i=2;i<60&&!d('pair');i++)b.hold(i+.5)"), ("few", "no('few');b.ctl.n.set(32)"), ("twin", "b.ctl.what.set('day');b.redraw();for(let i=0;i<3;i++)btn('Say it again')")],
  "invent": [("rescue", "b.ctl.lam.set(5);for(let i=0;i<14&&!d('rescue');i++){for(let k=0;k<9&&!d('rescue');k++){key(0,'ArrowRight');await step()}btn('Next sentence')}"), ("best", "for(const l of [0,2,4,5]){b.ctl.lam.set(l);await wait(400)}b.ctl.lam.set(4)"),
             ("noise", "no('noise');b.ctl.off.set(true);b.ctl.lam.set(6);for(let i=0;i<5;i++){btn('Next sentence');await step()}"), ("salad", "b.ctl.lam.set(0)")],
  "lag": [("zero", "b.ctl.lag.set(0)"), ("knee", "no('knee');for(let l=1;l<26&&!d('knee');l++){b.ctl.lag.set(l);b.redraw();await step()}"), ("buy", "no('buy');b.ctl.n.set(128);b.ctl.lag.set(1)")]},
"connections": {
  "ghostlink": [("near", "for(let k=0;k<9;k++)key(0,'ArrowRight');no('near');key(0,'b');for(let k=0;k<40&&!d('near');k++){key(0,'ArrowLeft');await step()}"), ("ref", "key(0,'a');for(let k=0;k<40;k++)key(0,'ArrowLeft');key(0,'b');for(let k=0;k<38;k++)key(0,'ArrowRight');await step();no('ref');b.ctl.ref.set(true)"),
                ("see", "b.ctl.ref.set(false);b.ctl.kind.set('link');b.redraw();await step();key(0,'a');for(let k=0;k<24&&!d('see');k++){key(0,'ArrowRight');await step()}"), ("blind", "for(let l=0;l<21&&!d('blind');l++){b.ctl.tau.set(l*5);b.redraw();await step()}")],
  "hairball": [("luck", "b.ctl.len.set(5)"), ("fix", "no('fix');b.ctl.rule.set('corr')"), ("leak", "no('leak');b.ctl.mode.set('leak')"), ("ghost", "b.ctl.mode.set('links');await step();no('ghost');b.ctl.what.set('lag')")],
  "wiring": [("commit", "btn('A drives B');await step();no('commit');btn('Poke A');btn('Poke B')"), ("leaky", "for(let k=0;k<8&&!d('leaky');k++){btn('Next brain');await step();if(b.truth()==='leak')btn('One source, two electrodes');await step()}"),
             ("three", "for(let k=0;k<4&&!d('three');k++){btn('Next brain');await step();btn({ab:'A drives B',ba:'B drives A',c:'Something hidden drives both',leak:'One source, two electrodes'}[b.truth()]);await step()}")]},
"timing": {
  "swing": [("calm", "b.ctl.phase.set(240);b.skip(45)"), ("feed", "no('feed');b.ctl.phase.set(60);b.skip(45)"), ("clock", "no('clock');b.ctl.mode.set('clock');b.skip(45)"), ("fake", "b.ctl.who.set('D');btn('Try all twelve phases');await wait(5000);no('fake');btn('Test the best one again');await wait(3000)")],
  "predict": [("opp", "b.ctl.d.set(84)"), ("turn", "no('turn');b.ctl.d.set(36)"), ("beta", "b.ctl.band.set('beta');b.ctl.d.set(40);await step();no('beta');b.ctl.pred.set(true)"), ("strong", "b.ctl.band.set('alpha');b.ctl.d.set(20);await step();no('strong');b.ctl.strong.set(true)")],
  "pairing": [("up", f"b.ctl.d.set(14);await step();no('up');{NIGHT}"), ("down", f"b.ctl.d.set(0);{NIGHT}"), ("rand", f"b.ctl.mode.set('rand');await step();no('rand');{NIGHT}"), ("slow", f"b.ctl.mode.set('spike');b.ctl.tr.set(18);b.ctl.d.set(24);{NIGHT}")]},
"states": {
  "ramp": [("same", "b.ctl.who.set('B');await step();no('same');b.ctl.who.set('C')"), ("ghost", "b.ctl.align.set('jump');await step();b.ctl.who.set('B');await step();b.ctl.who.set('A')"),
           ("match", "b.ctl.cells.set(20);b.ctl.verdict.set('climb');await step();b.ctl.who.set('B');b.ctl.verdict.set('ramp');await step();no('match');b.ctl.who.set('C');b.ctl.verdict.set('jump')"), ("blur", "no('blur');b.ctl.cells.set(2)")],
  "hmm": [("settle", "btn('One round');await step();no('settle');for(let i=0;i<40&&!d('settle');i++){btn('One round');await wait(20)}"), ("count", "btn('Try 1 to 8 states');await wait(6000);no('count');b.ctl.k.set(4)"),
          ("stuck", "for(let n=0;n<6&&!d('stuck');n++){btn('Start over from another guess');await wait(6500)}"), ("none", "b.ctl.world.set('smooth');await step();no('none');btn('Try 1 to 8 states');await wait(7000)")],
  "flow": [("hold", "b.ctl.f.set(0);b.ctl.tau.set(20);await step();btn('Push it');b.skip(1);no('hold');b.skip(2.4)"), ("shrink", "b.ctl.f.set(2);b.ctl.tau.set(.4);b.ctl.n.set(5);await step();for(let i=0;i<3;i++)btn('Record again')"),
           ("push", "b.ctl.n.set(100);await step();btn('Push it');b.skip(1.8);no('push');b.ctl.by.set('out');await step();btn('Push it');b.skip(1.8)")]},
"light": {
  "movie": [("share", "b.ctl.n.set(300);await step();no('share');b.ctl.n.set(1000)"), ("power", "b.ctl.n.set(10000);await step();no('power');b.ctl.mw.set(150)"), ("deep", "b.ctl.mw.set(5);b.ctl.n.set(100);b.ctl.z.set(.6);await step();no('deep');b.ctl.mw.set(150)"),
            ("cool", "b.ctl.z.set(.2);b.ctl.n.set(3000);b.ctl.mw.set(50);await step();no('cool');b.ctl.dye.set('s8')")],
  "unglow": [("tail", "b.ctl.half.set(.05)"), ("blind", "no('blind');b.ctl.half.set(.6)"), ("pair", "b.ctl.half.set(.15);b.ctl.set.set('pair');await step();no('pair');b.ctl.fr.set(60)"), ("count", "b.ctl.fr.set(30);b.ctl.set.set('mix');b.ctl.dye.set('s6');await step();no('count');b.ctl.half.set(.36)")],
  "whose": [("friends", "key(0,'ArrowLeft');await step();no('friends');for(let i=0;i<8;i++){key(0,'ArrowLeft');await wait(20)}"), ("clean", "no('clean');b.ctl.cut.set(.7)"), ("back", "no('back');b.ctl.cut.set(1.1)"), ("real", "b.ctl.who.set('pair');await step();no('real');b.ctl.cut.set(.7)")]},
"chips": {
  "quiet": [("half", "b.ctl.uw.set(2);await step();no('half');b.ctl.uw.set(4)"), ("floor", "b.ctl.uw.set(20);await step();no('floor');b.ctl.uw.set(40)"), ("cheap", "b.ctl.uw.set(4);await step();no('cheap');b.ctl.uw.set(5.5)"), ("narrow", "b.ctl.uw.set(.3);await step();b.ctl.band.set('low');await step();no('narrow');b.ctl.band.set('mid')")],
  "heat": [("all", "b.ctl.n.set(500);await step();no('all');b.ctl.n.set(1000)"), ("cool", "b.ctl.place.set('chest');b.ctl.send.set('count');await step();no('cool');b.ctl.place.set('brain')"), ("ten", "b.ctl.n.set(10000);await step();no('ten');b.ctl.place.set('chest')")],
  "throwaway": [("one", "b.ctl.what.set('bit')"), ("thousand", "b.ctl.what.set('count');b.ctl.bits.set(3);b.ctl.wait.set('2');await step();no('thousand');b.ctl.n.set(33)"), ("late", "b.ctl.n.set(96);await step();no('late');b.ctl.wait.set('6');b.ctl.bits.set(4)"),
                ("wrong", "b.ctl.what.set('bit');b.ctl.err.set(.003);await step();no('wrong');b.ctl.err.set(.03)")]}}

JS = """return (async()=>{b.visible=true;const bad=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),step=()=>wait(70),d=t=>f.querySelector('[data-task="'+t+'"]').classList.contains('done'),no=t=>{if(d(t))bad.push(t+' ticked too early')},
key=(i,k)=>f.querySelectorAll('canvas')[i].dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true})),btn=l=>{const x=[...f.querySelectorAll('button')].find(x=>x.textContent.trim()===l);if(!x)throw 'no button '+l;x.click()};
let p=0;const reach=async()=>{b.shoot(b.target()-p);const e=b.lastMiss();p=.98*p+.25*e;b.redraw();await step()};    // somebody who corrects a quarter of every miss
await wait(1500);const all=[...f.querySelectorAll('[data-task]')].map(e=>e.dataset.task);all.forEach(t=>{if(d(t))bad.push(t+' ticked at the start')});const tried=[];
%s
all.forEach(t=>{if(!tried.includes(t))bad.push(t+' has no solution here')});return JSON.stringify([tried,bad])})()"""

if __name__ == "__main__":
    import json
    n = wrong = 0; t0 = time.time()
    for ch in sys.argv[1:] or T:
        for sim, tasks in T[ch].items():
            steps = "\n".join("{%s;b.redraw();await wait(500);tried.push('%s');if(!d('%s'))bad.push('%s doesn\\'t tick')}" % (code, t, t, t) for t, code in tasks)
            r = send({"url": f"primer/{ch}.html", "w": 1200, "h": 900, "timeout": 110000, "shots": [{"sel": f"#sim-{sim}", "js": JS % steps, "state": False, "wait": 50}]}, 200)
            a = next((x for x in r["r"] if isinstance(x, str) and x.startswith("[[")), None); tried, bad = json.loads(a) if a else ([], [f"no answer {r['r']}"]); bad += [str(e)[:300] for e in r["err"]]
            n += len(tried); wrong += len(bad); print("LOOK" if bad else "ok  ", ch, sim, " ".join(tried), "| " + "; ".join(bad) if bad else "", flush=True)
    print(f"{n} tasks solved, {time.time() - t0:.0f} s, " + ("all fine" if not wrong else f"{wrong} to look at"))
