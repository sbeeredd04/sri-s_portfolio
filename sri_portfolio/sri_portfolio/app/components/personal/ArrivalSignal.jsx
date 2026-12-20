import s from "./ArrivalSignal.module.css";

// The same tuning scale appears in the radio and on the illustrated bay.
// It sweeps both ways, independent of download size or network speed.
export default function ArrivalSignal({ children }) {
  return (
    <span role="status" className={s.signal}>
      {children}
      <i aria-hidden="true" />
    </span>
  );
}
