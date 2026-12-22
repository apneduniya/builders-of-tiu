// Time of day for the hero scene, from the visitor's own clock (after boat.dev). Hours are local; the bands follow
// Kolkata's sun through the year closely enough: first light about 5, sunrise about 6:30, sunset about 5:30 pm.
export type Phase = "dawn" | "day" | "dusk" | "night";
export const PHASES: Phase[] = ["dawn", "day", "dusk", "night"];

export function phaseAt(d: Date): Phase {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 6.75) return "dawn";
  if (h >= 6.75 && h < 16.75) return "day";
  if (h >= 16.75 && h < 18.5) return "dusk";
  return "night";
}

/** `?sky=night` (or dawn, day, dusk) pins a phase, for reviewing the scene at any hour. */
export function currentPhase(): Phase {
  try {
    const q = new URLSearchParams(location.search).get("sky");
    if (q && (PHASES as string[]).includes(q)) return q as Phase;
  } catch {}
  return phaseAt(new Date());
}

/** The same rule as a tiny inline script, run before first paint so the hero never flashes the wrong sky. */
export const PHASE_SCRIPT = `(function(){try{var s=document.currentScript.parentElement,q=new URLSearchParams(location.search).get("sky"),d=new Date(),h=d.getHours()+d.getMinutes()/60,p=h>=5&&h<6.75?"dawn":h>=6.75&&h<16.75?"day":h>=16.75&&h<18.5?"dusk":"night";if(q==="dawn"||q==="day"||q==="dusk"||q==="night")p=q;s.dataset.phase=p}catch(e){}})()`;
