import { WINS } from "./wins";

export function WinsList() {
  return (
    <ul className="px-gd-wins">
      {WINS.map((w) => (
        <li key={w.href}>
          <b>{w.event}</b>
          <span>{w.what}.</span>
          <a href={w.href} target="_blank" rel="noopener noreferrer">
            {w.source}, {w.when.replace("Reported ", "")}
          </a>
        </li>
      ))}
    </ul>
  );
}
