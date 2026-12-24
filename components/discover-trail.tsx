/** A second viewpoint in the mountains from the opening scene. */
function grove(x: number, y: number, count: number, step: number, slope: number, height: number) {
  return Array.from({length: count}, (_, i) => {
    const h = Math.round(height * (.48 + ((i * 43 + 19) % 79) / 130));
    const w = Math.round(h * .165);
    const base = y + Math.round(i * slope);
    const cx = x + i * step;
    const points = [[0, 1], [.64,.55], [.3,.55], [.85,.27], [.52,.27], [1,0],
      [-1,0], [-.52,.27], [-.85,.27], [-.3,.55], [-.64,.55]];
    return 'M' + points.map(([dx,dy]) => `${cx + Math.round(dx*w)} ${base - Math.round(dy*h)}`).join(' ') + 'Z';
  }).join('');
}

const hills = [
  grove(0, 300, 28, 12, 1, 68), grove(351, 330, 23, 9, -2.35, 38),
  grove(665, 265, 26, 11, -1, 64), grove(822, 254, 17, 13, -2, 119)
].join('');
const foreground = grove(0, 338, 18, 19, 8, 163) + grove(837, 432, 14, 14, -8, 190);
const stars = Array.from({length: 97}, (_, i) =>
  `M${(i*269)%1000} ${(i*i*23+i*3)%187}h.1`
).join('');

export function DiscoverTrail() {
  return (
    <div className="trail-art" aria-hidden="true">
      <svg viewBox="0 0 1000 550" preserveAspectRatio="xMidYMid slice" fill="none">
        <defs>
          <linearGradient id="trail-sky" x2="0" y2="1">
            <stop stopColor="var(--sky-top)" />
            <stop offset=".35" stopColor="var(--sky-middle)" />
            <stop offset=".56" stopColor="var(--sky-horizon)" />
          </linearGradient>
          <radialGradient id="trail-halo">
            <stop stopColor="#f8eecc" stopOpacity=".45" />
            <stop offset="1" stopColor="#f8eecc" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="trail-ground" x2="0" y2="1">
            <stop stopColor="var(--slope)" />
            <stop offset="1" stopColor="var(--forest)" />
          </linearGradient>
        </defs>
        <path fill="url(#trail-sky)" d="M0 0H1000V550H0Z" />
        <g className="trail-stars" stroke="#f1fbff" strokeLinecap="round">
          <path d={stars} opacity=".68" strokeWidth="2" />
          <path d="M308 62v9m-4-4.5h8M755 82v12m-5-6h10M536 34v7m-3-3.5h6M900 53v8m-4-4h8"/>
          <path className="trail-shooting-star" strokeWidth="1.5" d="M726 24l-72 27"/>
        </g>
        <circle cx="436" cy="111" r="167" fill="url(#trail-halo)" />
        <circle cx="436" cy="111" r="35" fill="#fff5da" />
        <path fill="var(--far)" d="M0 238L176 131l38 29 60-10 93 51 35-8 43 23 67-47 15 3 35-27 56 48 30-15 51-45 26-9 47-49 14 16 21 5 80 61 113-23V353H0Z"/>
        <path fill="var(--snow)" d="M648 178l51-45 26-9 47-49 14 16 21 5 80 61-74-43 8 11-38-22 8 16-20-26-26 35 6-14-23 23-26 4zM445 216l67-47 15 3 35-27 56 48-52-33 5 11-12-10-30 20-16-5zM176 131l38 29 60-10 93 51-92-40-29 12 6-7-42 5Z"/>
        <path fill="var(--middle)" d="M0 181L100 163 212 227 277 199 363 225 410 221 472 245 546 213 606 220 699 172 724 178 795 149 827 156 937 100 1000 109V344H0Z"/>
        <path fill="var(--ridge)" d="M0 199L147 220 202 250 270 239 376 263 478 278 598 240 663 228 768 193 812 202 929 146 1000 130V330H0Z"/>
        <path fill="var(--water)" d="M0 278H628V376H0Z" />
        <path stroke="var(--snow)" opacity=".72" strokeWidth="2" d="M408 281h60m-74 5h39m9 0h19m-58 5h60m-45 5h42m-23 6h20m-54 4h39m-21 7h30M320 288h50m106 2h30m-167 14h37"/>
        <path fill="var(--trees)" d={hills} />
        <path fill="var(--trees)" d="M0 281L189 278 391 322 460 310 568 272 664 258 814 234 1000 201V550H0Z" />
        <path fill="url(#trail-ground)" d="M0 290Q238 275 348 341C428 353 485 274 606 263Q770 253 1000 352V550H0Z" />
        <path fill="var(--path)" d="M606 264C558 294 438 299 444 321C450 343 526 348 478 385C430 422 340 461 244 550H142C295 435 412 412 459 372C497 341 436 350 431 322C426 294 552 290 602 264Z" />
        <path className="trail-route" stroke="#ffdfa1" strokeLinecap="round" strokeWidth="3" pathLength="1" d="M193 550C318 448 421 417 468 378C511 345 443 346 437 322C432 297 555 292 604 264"/>
        <g transform="translate(556 180)">
          <path fill="var(--trees)" d="M0 86L45 8H87L132 75 82 88Z" />
          <path fill="#213956" d="M5 84L45 12 84 84Z" />
          <path fill="var(--forest)" d="M74 36V4H84V36ZM41 8H91L137 76 85 81Z"/>
          <path stroke="var(--snow)" strokeWidth="4" strokeLinejoin="round" d="M-3 87L44 8H91L137 76M44 8L87 84"/>
          <path fill="#ffc771" d="M25 73L45 34 66 73ZM40 74h11v10H40Z"/>
          <g className="trail-lamp">
            <circle cx="45" cy="64" r="62" fill="url(#trail-halo)"/>
            <path fill="#fff2b0" d="M25 73L45 34 66 73ZM40 74h11v10H40Z"/>
          </g>
          <path stroke="#132942" strokeWidth="3" d="M45 32V74M28 59H63M35 61V75M56 61V75" />
        </g>
        <path fill="var(--forest)" d={foreground} />
        <path fill="var(--forest)" d="M0 306Q230 339 406 550H0ZM1000 289Q794 364 620 550H1000Z" />
      </svg>
    </div>
  );
}
