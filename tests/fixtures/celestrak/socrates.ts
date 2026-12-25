const pairs = [
  ["<a href='#'>GP</a>", "62902", "COSMOS 2581 [+]", "0.25", "2026-12-20 16:07:22.573", "0.003", "0.000", "GP", "62903", "COSMOS 2582 [+]", "0.25", "3.12E-04", "0.21"],
  ["GP", "59765", "STARLINK-11106 [+]", "1.29", "2026-12-23 18:46:52.573", "0.009", "14.296", "GP", "57429", "ROCKET BODY [-]", "0.25", "1.23E-05", "0.07"],
];

export function socratesFixture(rows: "ready" | "empty" = "ready") {
  return `<!doctype html><html><body>
<table><tr><td>SOCRATES</td></tr></table>
<table><tr><td>
<p><i>Data current as of 2026 Dec 19 12:29:39 UTC</i></p>
<p>Computation Interval: Start = 2026 Dec 19 14:00:00 UTC, Stop = 2026 Dec 26 14:00:00 UTC<br>
Computation Threshold: 5.0 km<br>
Considering: 16,954 Primaries, 33,071 Secondaries (171,599 Conjunctions)</p>
</td></tr></table>
<table>
<tr class="header">
<th rowspan="2">Data<br>&amp;<br>Graphs</th><th rowspan="2">NORAD<br>Catalog Number</th>
<th rowspan="2">Name [Ops Status]</th><th rowspan="2">Days<br>Since<br>Epoch</th>
<th rowspan="2">TCA<br>(UTC)</th><th>Min<br>Range<br>(km)</th><th>Relative<br>Speed<br>(km/sec)</th>
</tr>
<tr class="header"><th><a href="#">Max<br>Probability</a></th><th>Dilution<br>Threshold<br>(km)</th></tr>
${rows === "ready" ? pairs.map((pair) => {
    const first = pair.slice(0, 7).map((cell, index) => index === 4 ? `<td rowspan="2">${cell}</td>` : `<td>${cell}</td>`).join("");
    const second = pair.slice(7).map((cell) => `<td>${cell}</td>`).join("");
    return `<tr>${first}</tr><tr>${second}</tr>`;
  }).join("") : ""}
</table></body></html>`;
}
