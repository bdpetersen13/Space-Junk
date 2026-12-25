import { classNames, rounded, setLabel, type OrbitObject } from "./orbit-field-data";
import styles from "./orbit-field.module.css";

export function ObjectTable({ objects, page, cursor, onPage, onSelect }: {
  objects: OrbitObject[];
  page: number;
  cursor: number | null;
  onPage: (page: number) => void;
  onSelect: (id: number) => void;
}) {
  const size = 25;
  const start = page * size;
  const visible = objects.slice(start, start + size);
  if (!visible.length) return <p className={styles.meta}>No loaded objects match this search.</p>;
  return (
    <div className={styles.results}>
      <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Loaded orbital objects">
        <table>
          <thead><tr><th scope="col">Name</th><th scope="col">NORAD ID</th><th scope="col">Class</th><th scope="col">Set</th><th scope="col">Altitude</th></tr></thead>
          <tbody>
            {visible.map((object) => (
              <tr key={object.id} aria-current={object.id === cursor || undefined}>
                <th scope="row"><button type="button" onClick={() => onSelect(object.id)}>{object.name}</button></th>
                <td>{object.id}</td><td>{classNames[object.class]}</td><td>{setLabel(object.set)}</td>
                <td>{object.position ? `${rounded.format(object.position.altitude)} km` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {objects.length > size && (
        <div className={styles.pagination}>
          <button type="button" className={styles.control} disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
          <p className={styles.meta} role="status">{start + 1}–{start + visible.length} of {rounded.format(objects.length)}</p>
          <button type="button" className={styles.control} disabled={start + size >= objects.length} onClick={() => onPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
