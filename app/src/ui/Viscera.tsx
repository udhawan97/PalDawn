import { useId } from 'react'

function Labels({ lines }: { lines: [string, number, number, number, number, number][] }) {
  return <g className="plate-labels" fontFamily="Arial, sans-serif" fontSize="17" fontWeight="600" fill="#193c47">
    {lines.map(([name, x, y, elbow, cx, cy]) => <g key={name}>
      <text x={x} y={y - 7} textAnchor={x < elbow ? 'start' : 'end'}>{name}</text>
      <path d={`M${x} ${y}H${elbow}L${cx} ${cy}`} stroke="#204751" fill="none" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r="3.7" stroke="#fffaf0" strokeWidth="1.5" />
    </g>)}
  </g>
}

function EdgeTone({ outline }: { outline: string }) {
  const id = useId()
  return <>
    <defs>
      <clipPath id={id + 'edge'}><path d={outline}/></clipPath>
      <filter id={id + 'soft'}><feGaussianBlur stdDeviation="6"/></filter>
    </defs>
    <g clipPath={`url(#${id}edge)`} fill="none">
      <g filter={`url(#${id}soft)`}>
        <path d={outline} stroke="#531b39" strokeWidth="23" opacity=".55" transform="translate(-6 -8)"/>
        <path d={outline} stroke="#ffebbf" strokeWidth="14" opacity=".64" transform="translate(6 8)"/>
      </g>
    </g>
  </>
}

export function Brain() {
  const id = 'brain' + useId()
  const cortex = 'M110 293C80 294 65 272 68 246Q54 225 70 202Q66 179 90 164Q87 146 116 134Q121 113 151 111Q167 94 190 98Q200 81 229 86Q249 71 271 81Q293 69 315 82Q344 77 358 91Q384 86 402 107Q432 108 443 127Q472 132 478 157Q502 164 505 188Q526 200 523 221Q541 241 530 261Q535 284 514 292Q502 309 479 305Q458 319 436 310Q422 322 401 319Q381 337 355 334Q345 350 319 346Q303 358 283 350Q263 363 246 355Q231 362 216 351Q193 352 186 336Q169 329 174 309L179 293Q162 305 145 295Q124 307 110 293Z'
  return <g>
    <defs>
      <filter id={id + 'depth'}><feGaussianBlur stdDeviation="4"/></filter>
      <radialGradient id={id + 'tissue'} cx=".4" cy=".24" r=".84">
        <stop stopColor="#ffebd9"/><stop offset=".4" stopColor="#efbcac"/><stop offset=".78" stopColor="#ce827f"/><stop offset="1" stopColor="#934c58"/>
      </radialGradient>
      <linearGradient id={id + 'stem'} x2="1" y2="0">
        <stop stopColor="#a67266"/><stop offset=".35" stopColor="#f6daba"/><stop offset=".68" stopColor="#e7b694"/><stop offset="1" stopColor="#92505b"/>
      </linearGradient>
      <path id={id + 'folia'} d="M320 333Q357 311 426 295L469 295C511 344 479 394 428 404Q375 418 345 380Z"/>
      <clipPath id={id + 'hind'}><use href={'#' + id + 'folia'}/></clipPath>
      <clipPath id={id + 'surface'}><path d={cortex}/></clipPath>
      <path id={id + 'sulci'} d="
        M315 82C323 116 290 113 301 145S274 173 283 201Q290 216 271 235
        M151 111Q147 133 168 137T218 122Q235 112 238 136T257 159Q269 160 266 175T252 197
        M229 86Q245 98 225 106M190 98Q180 104 194 117M271 81Q290 94 272 109T269 144
        M116 134Q149 142 146 159C142 178 176 185 188 164Q205 136 227 155
        M90 164Q108 152 117 172T153 201Q172 203 173 228T188 253
        M70 202C82 185 103 189 111 211S143 212 146 229Q152 246 124 245T99 265Q102 279 110 293
        M68 246Q68 219 94 224M145 295Q131 281 141 270T169 268
        M173 228Q184 216 208 214T226 195C220 174 203 178 197 191Q192 202 184 195
        M358 91C333 99 350 131 323 143M337 128Q361 136 368 116T402 107
        M329 176Q315 173 321 193T301 224M321 193Q340 192 355 163T394 149Q408 154 419 138T443 127
        M355 163Q347 150 363 145M389 114Q390 134 399 136
        M435 159C417 188 393 159 380 183Q375 197 350 203M478 157Q468 147 459 165T439 187Q418 190 423 214T401 234
        M505 188Q488 170 478 194T453 205Q443 196 443 215
        M523 221Q511 200 495 216T467 226Q452 214 444 235T411 258
        M530 261Q513 267 514 250T489 240Q474 250 480 265T458 282Q441 276 436 310
        M479 305Q477 287 493 287M401 319Q388 288 415 291T448 263
        M179 293Q204 283 218 266T256 250C289 246 307 245 335 225Q351 211 368 220T395 205
        M186 336Q190 309 207 309T242 293Q269 270 295 274T345 249Q355 236 376 245T405 251
        M216 351Q206 334 228 327T261 310Q277 295 290 299T331 283Q348 264 374 276T401 270
        M246 355Q241 343 266 339T303 319Q310 306 326 306T366 295M283 350Q290 334 310 340M355 334Q345 322 364 319"/>
    </defs>
    <path fill={`url(#${id}stem)`} stroke="#945356" strokeWidth="2" d="M267 315Q256 349 293 368Q312 384 326 431Q342 438 359 424L342 380Q339 355 373 333L365 307Z"/>
    <path fill="none" stroke="#9b6460" strokeWidth="1.6" d="M285 364Q322 366 335 340M296 374Q318 374 342 357M307 372Q325 392 337 429M320 367Q342 393 345 420"/>
    <use href={'#' + id + 'folia'} fill={`url(#${id}tissue)`} stroke="#863e51" strokeWidth="2.5"/>
    <g clipPath={`url(#${id}hind)`} fill="none">
      {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M326 ${303 + i * 4}Q372 ${351 + i * 4} 421 ${312 + i * 4.5}T506 ${297 + i * 4.7}`} stroke={i % 5 ? '#85404d' : '#662d40'} strokeWidth={i % 5 ? 1.4 : 2.8} opacity=".79"/>)}
      <path d="M368 317Q351 347 372 373T428 411M443 297Q447 322 427 341T398 404" stroke="#f4bba5" strokeWidth="7" opacity=".36"/>
      <path d="M346 343Q423 307 493 312" stroke="#61213b" strokeWidth="28" opacity=".64" filter={`url(#${id}depth)`}/>
    </g>
    <path d={cortex} fill={`url(#${id}tissue)`} stroke="#894652" strokeWidth="2.3"/>
    <g clipPath={`url(#${id}surface)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path fill="#b18199" fillOpacity=".18" d="M313 71C323 116 290 113 301 145S274 173 283 201Q290 216 262 246L355 220L420 213L468 130L374 75Z"/>
      <use href={'#' + id + 'sulci'} stroke="#742540" strokeWidth="16" opacity=".39" transform="translate(-2 -3)" filter={`url(#${id}depth)`}/>
      <use href={'#' + id + 'sulci'} stroke="#8f424e" strokeWidth="9" opacity=".19"/>
      <use href={'#' + id + 'sulci'} stroke="#ffedda" strokeWidth="2.7" opacity=".65" transform="translate(2 5)"/>
      <use href={'#' + id + 'sulci'} stroke="#833f4e" strokeWidth="4.3" opacity=".67"/>
      <use href={'#' + id + 'sulci'} stroke="#532336" strokeWidth="1.1" opacity=".83"/>
      <path d="M174 309Q179 283 215 269Q233 249 268 249T334 226" stroke="#68263d" strokeWidth="5"/>
      <path stroke="#ab6060" strokeWidth="1.8" d="M89 253Q74 244 79 236M102 202Q96 207 86 207M127 221L121 232M117 172Q122 174 133 168M168 137Q166 157 183 149M216 122Q220 132 211 138M203 222L205 240M261 92Q248 105 254 119M310 164Q292 179 303 192M333 99Q334 114 326 118M372 129L380 138M374 175Q356 183 362 194M393 162Q381 163 379 154M412 193Q398 195 389 186M453 144L444 155M472 178Q466 195 452 192M423 245Q432 223 434 241M491 267Q502 264 500 255M414 274Q427 284 430 268M316 277Q320 265 330 260M257 321Q254 327 241 323M276 282L276 292M243 268Q236 269 236 280"/>
      <path stroke="#ffedda" strokeWidth="4" opacity=".6" d="M99 154Q115 140 130 155M128 133Q131 121 145 120M160 119Q169 104 181 107M201 103L214 96M251 88L264 87M80 194Q79 174 98 173M120 205Q122 190 140 194M153 186Q180 194 193 172M185 228Q207 218 218 221M228 219Q269 220 272 176M310 92Q315 102 306 109M318 155Q324 143 339 141M344 115Q348 94 369 100M382 107Q401 111 408 124M415 160Q433 134 453 143M384 201Q388 178 417 183M405 218Q407 206 397 198M485 212Q495 188 515 211M191 300Q214 291 220 281M245 271Q270 257 298 259M323 289Q352 275 370 282M258 347Q289 341 297 326M483 280L505 268"/>
      <path stroke="#ac4445" strokeWidth="2.2" d="M160 300Q194 285 214 265Q225 252 251 249C262 239 245 226 234 223Q224 218 230 204M251 249Q313 241 332 225T378 219M298 242Q318 231 323 208T349 188M214 265Q255 281 271 270T317 265"/>
      <path stroke="#9f4148" strokeWidth="1" d="M230 204L229 191L234 180M236 225L217 226L195 239M324 207Q331 190 323 180M340 220L349 210L351 202M282 245L294 229L299 214M272 270L298 282L313 279M246 275Q234 284 231 297"/>
    </g>
    <EdgeTone outline={cortex}/>
    <path d={cortex} fill="url(#hatch)" opacity=".18"/>
    <Labels lines={[['Frontal lobe', 38, 63, 143, 175, 163], ['Parietal lobe', 564, 66, 447, 380, 165], ['Temporal lobe', 40, 416, 166, 244, 305], ['Cerebellum', 560, 440, 455, 422, 361]]}/>
  </g>
}

export function Kidneys() {
  const id = 'renal' + useId()
  const whole = 'M232 191C244 130 202 94 150 108C84 126 47 197 56 281C63 345 100 385 150 379C202 375 234 337 215 299C205 279 180 266 189 239C198 217 224 221 232 191Z'
  const section = 'M364 163C349 111 389 76 436 82C510 91 552 161 546 245C542 305 506 357 451 354C402 351 364 321 380 276C388 252 413 247 409 223C405 203 374 200 364 163Z'
  return <g strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <radialGradient id={id + 'capsule'} cx=".38" cy=".28" r=".78">
        <stop stopColor="#edaf96"/><stop offset=".44" stopColor="#cb736b"/><stop offset=".82" stopColor="#a0444d"/><stop offset="1" stopColor="#662c43"/>
      </radialGradient>
      <radialGradient id={id + 'cortex'} cx=".44" cy=".41" r=".61">
        <stop stopColor="#b05c51"/><stop offset=".7" stopColor="#f4c29a"/><stop offset="1" stopColor="#c7695e"/>
      </radialGradient>
      <pattern id={id + 'granules'} width="13" height="11" patternUnits="userSpaceOnUse">
        <path d="M2 3h.8M6 8h.3M9 1h.6M11 6h.3M1 10h.1" stroke="#933841" strokeWidth="1.6" opacity=".42"/>
        <path d="M2 2h.6M6 7h.4M8 3h.2M11 5h.5" stroke="#fff6cc" strokeWidth="1.3" opacity=".7"/>
      </pattern>
      <linearGradient id={id + 'core'} x2="0" y2="1">
        <stop stopColor="#872f46"/><stop offset=".52" stopColor="#bf5c5b"/><stop offset="1" stopColor="#e79277"/>
      </linearGradient>
      <linearGradient id={id + 'sinus'} x2="1" y2=".6">
        <stop stopColor="#f1bb8f"/><stop offset=".56" stopColor="#fff3d3"/><stop offset="1" stopColor="#e4aa80"/>
      </linearGradient>
      <g id={id + 'pyramid'}>
        <path d="M-17 4Q-23 -4 -1 -5Q21 -7 18 3L5 41Q0 48 -5 41Z" fill={`url(#${id}core)`} stroke="#963b47" strokeWidth="1.2"/>
        {[-14,-10,-6,-2,2,6,10,14].map(x => <path key={x} d={`M${x} 1L${x / 4} ${37 - Math.abs(x / 3)}`} stroke="#ffcb9e" strokeWidth="1.3" opacity=".65"/>)}
        <path d="M-11 36Q-10 53 0 55Q10 53 11 36Q1 54 -11 36" fill="#fff2cb" stroke="#bd805e"/>
        <path d="M-23 19Q-27 -5 -15 -9Q-6 -12 2 -10M-21 8L-31 3M-17 -8L-23 -16" fill="none" stroke="#a43540" strokeWidth="2"/>
        <path d="M-20 27Q-23 -2 -13 -6Q-6 -10 6 -8" stroke="#626789" fill="none" strokeWidth="1.5"/>
      </g>
      <path id={id + 'ureters'} d="M176 253C221 255 233 269 231 319Q229 390 252 429M421 222C372 227 368 259 368 307Q369 370 349 428"/>
      <path id={id + 'artery'} d="M312 99Q318 195 311 277L312 361"/>
      <path id={id + 'vein'} d="M278 102Q288 187 281 263L281 361"/>
      <path id={id + 'calyces'} d="M393 219Q453 214 452 156M438 194Q438 177 427 157M445 190L461 177M430 213L474 201M430 213L478 218M420 217Q452 226 446 273M445 245L473 254M446 265L461 274"/>
    </defs>

    <use href={'#' + id + 'ureters'} stroke="#ad765d" strokeWidth="15" fill="none"/>
    <use href={'#' + id + 'ureters'} stroke="#efc595" strokeWidth="12" fill="none"/>
    <use href={'#' + id + 'ureters'} stroke="#fff3c7" strokeWidth="4" fill="none" transform="translate(-2 0)"/>
    <g fill="none" strokeLinecap="butt">
      {['artery','vein'].map((v, i) => <g key={v}>
        <use href={'#' + id + v} stroke={i ? '#26495d' : '#972f3a'} strokeWidth={i ? 29 : 26}/>
        <use href={'#' + id + v} stroke={i ? '#51869e' : '#d55852'} strokeWidth={i ? 25 : 22}/>
        <use href={'#' + id + v} stroke={i ? '#90bacc' : '#f39780'} strokeWidth="8" transform="translate(-5 0)"/>
        <use href={'#' + id + v} stroke="#fff" opacity=".35" strokeWidth="2" transform="translate(-7 0)"/>
      </g>)}
      <path d="M184 241Q233 217 271 227M315 211Q350 182 419 212" stroke="#9e323c" strokeWidth="16"/>
      <path d="M184 240Q233 216 271 226M315 210Q350 181 419 211" stroke="#dd5a52" strokeWidth="11"/>
      <path d="M184 237Q233 213 269 223M319 204Q350 181 419 208" stroke="#ffc3a6" strokeWidth="3"/>
      <path d="M179 250Q228 243 284 256M287 241Q338 227 417 226" stroke="#30556d" strokeWidth="21"/>
      <path d="M179 249Q228 242 284 255M287 240Q338 226 417 225" stroke="#56879e" strokeWidth="16"/>
      <path d="M179 244Q228 237 284 250M287 235Q338 221 417 220" stroke="#a5d0d8" strokeWidth="4"/>
      <path d="M271 253L289 257M286 241L302 238" stroke="#56879e" strokeWidth="11"/>
      <path d="M276 248L287 250M284 235L299 232" stroke="#a5d0d8" strokeWidth="3"/>
      <ellipse cx="278" cy="102" rx="13.6" ry="3.5" stroke="#58889e" fill="#244f66" strokeWidth="2"/>
      <ellipse cx="312" cy="99" rx="12" ry="3.5" stroke="#cf5e50" fill="#7c3240" strokeWidth="2"/>
      <path d="M190 242L216 218L224 194M196 250Q211 265 216 280" stroke="#3e738b" strokeWidth="7"/>
    </g>
    <path fill={`url(#${id}capsule)`} stroke="#7b3542" strokeWidth="2.2" d={whole}/>
    <g fill="none">
      <path d="M184 206Q146 247 190 291M85 299Q97 328 137 343" stroke="#662c43" strokeWidth="17" opacity=".19" style={{ filter: 'blur(6px)' }}/>
      <path d="M83 224Q93 154 156 133Q184 127 201 150M76 266Q83 314 108 338" stroke="#ffe3ba" strokeWidth="16" opacity=".49" style={{ filter: 'blur(4px)' }}/>
      <path d="M86 211Q101 157 149 141M167 129Q188 127 198 146M76 269L81 294" stroke="#ffe4c8" strokeWidth="3.3" opacity=".74"/>
      <path d="M93 274Q112 239 149 236T200 204M124 241Q133 213 115 204T105 173M124 207Q140 192 151 191T188 157M161 236Q136 255 151 285T137 327M145 270Q123 268 100 303M151 285Q175 284 185 306M150 311L164 346M147 193L146 169L137 155" stroke="#783e55" strokeWidth="1.8" opacity=".53"/>
      <path d="M91 257L115 245L124 258M144 224Q139 200 158 196M158 180Q166 181 203 174M178 223L174 198M152 280Q165 267 163 255M125 279L122 319L107 334M153 303L178 320L187 338M116 206L91 204" stroke="#f4b393" strokeWidth="1.3" opacity=".72"/>
    </g>

    <EdgeTone outline={whole}/>
    <path d={whole} fill="url(#hatch)" opacity=".25"/>
    <path d={section} fill={`url(#${id}capsule)`} stroke="#783643" strokeWidth="2.2"/>
    <path d="M376 159C364 109 401 84 438 92C506 104 543 168 537 244C532 301 498 350 451 344C410 339 378 316 390 282C397 262 425 250 419 220C413 192 386 192 376 159Z" fill={`url(#${id}cortex)`} stroke="#fdd1af" strokeWidth="4"/>
    <path d={section} fill={`url(#${id}granules)`}/>
    <path d="M414 158Q400 114 427 124Q499 143 505 211Q510 278 466 311Q415 320 422 290Q450 239 414 158" fill={`url(#${id}sinus)`} stroke="#d38469" strokeWidth="2"/>
    <path d="M415 179C427 204 430 236 414 259Q386 263 376 287Q370 257 381 240L406 223Z" fill={`url(#${id}sinus)`}/>
    <use href={'#' + id + 'calyces'} stroke="#c18161" strokeWidth="16" fill="none"/>
    <use href={'#' + id + 'calyces'} stroke="#fff2cb" strokeWidth="12" fill="none"/>
    {[[398,132,-48],[443,117,-12],[484,144,37],[508,181,59],[515,223,99],[508,268,111],[481,306,147],[433,310,199]].map(([x,y,angle]) =>
      <use key={x} href={'#' + id + 'pyramid'} transform={`translate(${x} ${y}) rotate(${angle}) scale(.91 .77)`}/>)}
    <path d="M396 205Q426 208 426 183L417 169M425 192Q442 181 449 160M412 207Q453 205 479 187M416 223Q439 223 484 239M418 224Q437 230 429 276M431 239Q433 260 450 278" fill="none" stroke="#b54447" strokeWidth="3.3"/>
    <path d="M404 222Q428 216 433 195L448 184M427 206L470 201M409 228Q425 236 425 262L415 279M425 238Q448 237 453 268" fill="none" stroke="#507892" strokeWidth="3"/>
    <EdgeTone outline={section}/>
    <path d={section} fill="url(#hatch)" opacity=".16"/>
    <Labels lines={[['Renal artery', 46, 68, 201, 237, 225], ['Renal cortex', 562, 56, 447, 474, 116], ['Renal pyramid', 567, 402, 437, 473, 292], ['Ureter', 70, 409, 163, 235, 368]]}/>
  </g>
}

export function Pancreas() {
  const id = 'pancreas' + useId()
  const gland = 'M119 246Q116 224 133 217Q132 194 159 197Q168 178 189 196Q206 182 224 199Q239 188 252 199Q263 184 280 189Q292 167 317 177Q332 158 352 167Q368 143 382 151Q402 127 425 137Q436 121 459 126Q475 108 487 120Q505 104 516 122Q537 120 536 137Q553 156 535 168Q536 187 514 185Q500 203 484 199Q472 216 453 210Q438 231 422 223Q414 244 391 238Q378 256 360 249Q344 267 327 256Q309 267 292 259Q282 272 266 266Q237 259 221 282Q240 286 245 299Q266 291 271 310Q275 324 256 327Q244 344 227 336Q211 348 194 335Q169 345 159 323Q137 321 138 301Q117 289 124 269Q110 260 119 246Z'
  return <g strokeLinejoin="round">
    <defs>
      <linearGradient id={id + 'base'} x1=".2" y1=".2" x2=".36" y2=".89">
        <stop stopColor="#eeb579"/><stop offset=".54" stopColor="#d78c63"/><stop offset="1" stopColor="#a14e43"/>
      </linearGradient>
      <radialGradient id={id + 'lobule'} cx=".33" cy=".27" r=".72">
        <stop stopColor="#fff2c1"/><stop offset=".5" stopColor="#fac182"/><stop offset=".83" stopColor="#d28058"/><stop offset="1" stopColor="#92424a"/>
      </radialGradient>
      <clipPath id={id + 'border'}><path d={gland}/></clipPath>
      <path id={id + 'gut'} d="M206 142C163 160 82 138 84 226Q84 258 92 292C106 392 244 376 295 346Q317 331 321 307"/>
      <path id={id + 'spleen'} d="M261 152C293 128 292 197 316 171S346 117 366 144C387 172 390 120 407 122S439 147 450 112Q455 90 473 105T520 105"/>
      <path id={id + 'duct'} d="M106 268C162 288 181 250 207 239C245 223 304 237 350 215S466 163 514 153"/>
      <path id={id + 'branches'} d="M151 272Q146 253 154 228M161 268Q177 279 161 303M183 256Q168 239 181 211M193 249Q210 273 194 290T218 320M195 290L179 318M219 236Q214 215 202 204M249 231L264 206M273 231L290 244M288 230Q287 211 306 195M308 227L332 248M327 223Q341 200 334 185M352 214L379 225M372 205L380 175M393 196L411 213M414 188L429 150M435 180L463 192M459 172L467 150M480 166L495 181"/>
      <g id={id + 'cluster'}>
        <path fill={`url(#${id}lobule)`} stroke="#aa5f45" strokeWidth="1.1" d="M-21 -1Q-25 -13 -12 -14C-7 -23 6 -20 8 -13Q21 -15 19 -5Q26 2 19 8Q19 17 8 16Q-1 24 -8 15Q-20 16 -17 7Q-25 5 -21 -1Z"/>
        <path d="M-13 -13Q-10 -7 -14 -5M9 -13Q4 -9 7 -3Q10 3 18 1M-17 7Q-3 1 -6 12M9 15L7 9" fill="none" stroke="#b06045" opacity=".52"/>
        <path d="M-18 -8L-15 -10M-8 -12Q-3 -18 2 -14M10 -9L14 -9M-15 2L-9 0M-3 7Q3 4 6 8" stroke="#fff4cc" strokeWidth="2.4" opacity=".7" fill="none"/>
      </g>
      <pattern id={id + 'texture'} width="14" height="13" patternUnits="userSpaceOnUse">
        <path d="M2 3L5 2M6 11L7 8M11 6L13 5" stroke="#944636" strokeWidth=".9"/>
        <path d="M2 4L5 3M7 11L8 8M11 7L13 6" stroke="#fff5df" strokeWidth="1.1"/>
      </pattern>
    </defs>
    <g fill="none" strokeLinecap="butt">
      <use href={'#' + id + 'gut'} stroke="#905553" strokeWidth="68"/>
      <use href={'#' + id + 'gut'} stroke="#bc7563" strokeWidth="64"/>
      <use href={'#' + id + 'gut'} stroke="#db9279" strokeWidth="57" transform="translate(-2 -2)"/>
      <use href={'#' + id + 'gut'} stroke="#efb193" strokeWidth="41" transform="translate(-6 -5)"/>
      <use href={'#' + id + 'gut'} stroke="#fbd4ae" strokeWidth="17" transform="translate(-11 -9)"/>
      <path d="M144 123Q131 148 151 183M115 129Q105 162 132 190M87 140Q85 176 120 194M61 180Q80 200 111 197M57 201Q85 215 113 204M53 242Q80 251 115 236M63 301Q94 315 121 286M82 344Q107 349 133 317M116 378Q135 372 144 338M170 396Q186 379 179 352M212 397Q225 382 215 347M268 391Q278 363 251 339M310 376Q313 349 271 330M344 338Q329 311 285 319" stroke="#99504e" strokeWidth="2.3" opacity=".38"/>
      <ellipse cx="205" cy="142" rx="8" ry="33" transform="rotate(-21 205 142)" fill="#9d4c4e" stroke="#814448" strokeWidth="2"/>
      <ellipse cx="204" cy="142" rx="5" ry="24" transform="rotate(-21 204 142)" fill="#682d41"/>
      <path d="M86 150Q90 171 104 174M118 365Q140 375 158 371M193 377Q226 364 257 377M70 237Q79 228 96 232" stroke="#fff6dc" strokeWidth="3.3" opacity=".63"/>
      <ellipse cx="321" cy="307" rx="33" ry="8" transform="rotate(13 321 307)" fill="#9d4c4e" stroke="#814448" strokeWidth="2"/>
      <ellipse cx="321" cy="307" rx="24" ry="5" transform="rotate(13 321 307)" fill="#682d41"/>
      <use href={'#' + id + 'spleen'} stroke="#8b3340" strokeWidth="14"/>
      <use href={'#' + id + 'spleen'} stroke="#dd5c53" strokeWidth="10"/>
      <use href={'#' + id + 'spleen'} stroke="#ffb58a" strokeWidth="3" transform="translate(0 -2)"/>
      <path d="M234 111Q232 187 257 253Q375 254 521 173" stroke="#2d5470" strokeWidth="19"/>
      <path d="M234 111Q232 187 257 253Q375 254 521 173" stroke="#5788a0" strokeWidth="15"/>
      <path d="M231 111Q229 187 254 253Q375 258 521 177" stroke="#a2c5cf" strokeWidth="4"/>
    </g>
    <use href={'#' + id + 'gut'} stroke="url(#hatch)" opacity=".2" strokeWidth="65" fill="none" strokeLinecap="butt"/>
    <path d={gland} fill={`url(#${id}base)`} stroke="#934d45" strokeWidth="2.9"/>
    <g clipPath={`url(#${id}border)`} strokeLinecap="round">
      {[[145,214,6],[176,206,55],[212,212,52],[242,215,25],[272,206,-23],[308,191,20],[343,181,16],[375,165,70],[407,150,11],[441,145,-38],[472,137,29],[502,132,-20],[531,144,53],
        [130,243,51],[162,235,21],[195,233,24],[223,242,-18],[254,242,29],[287,231,47],[321,219,-24],[355,207,31],[386,193,53],[420,178,-8],[453,171,-63],[485,165,35],[517,161,12],
        [140,275,22],[175,264,6],[207,265,36],[236,265,48],[274,258,21],[307,251,-27],[339,242,31],[375,231,-35],[405,219,6],[436,204,-45],[468,193,37],[497,185,61],
        [154,298,-45],[184,295,38],[214,303,-5],[181,321,-37],[210,327,51],[239,320,-31],[261,313,51]].map(([x,y,a]) =>
        <use key={x + '-' + y} href={'#' + id + 'cluster'} transform={`translate(${x} ${y}) rotate(${a}) scale(${1 + (x % 3) / 11} ${.93 + (y % 5) / 18})`}/>)}
      <path d={gland} fill={`url(#${id}texture)`} opacity=".34"/>
      <path d="M124 258Q142 211 188 203M126 275Q150 316 194 328Q214 309 239 324M286 182Q300 203 341 202M383 153Q403 171 426 163T464 136M406 225Q419 201 446 204T482 187" fill="none" stroke="#ad5545" strokeWidth="2.2"/>
      <path d="M121 253Q135 238 129 230M145 226Q155 228 166 216M165 319Q181 310 185 296M328 201L344 189L364 185M432 162L445 148M449 203L464 188" fill="none" stroke="#975047" strokeWidth="1.2"/>
      <use href={'#' + id + 'branches'} fill="none" stroke="#9b624b" strokeWidth="5"/>
      <use href={'#' + id + 'branches'} fill="none" stroke="#fff2c3" strokeWidth="2.8"/>
    </g>
    <EdgeTone outline={gland}/>
    <g fill="none" strokeLinecap="round">
      <use href={'#' + id + 'duct'} stroke="#612235" opacity=".5" strokeWidth="14" transform="translate(2 4)" style={{ filter: 'blur(2px)' }}/>
      <use href={'#' + id + 'duct'} stroke="#905343" strokeWidth="12"/>
      <use href={'#' + id + 'duct'} stroke="#f9daa2" strokeWidth="8.5"/>
      <use href={'#' + id + 'duct'} stroke="#fff9cc" strokeWidth="4" transform="translate(0 -1)"/>
    </g>
    <g fill="none" strokeLinecap="butt">
      <path d="M244 267Q262 259 289 264" stroke="#873f37" strokeWidth="3"/>
      <path d="M257 264Q250 301 259 341L267 408" stroke="#38607c" strokeWidth="17"/>
      <path d="M257 264Q250 301 259 341L267 408" stroke="#6f9fb3" strokeWidth="12.5"/>
      <path d="M254 264Q247 301 256 341L264 408" stroke="#bed5da" strokeWidth="3"/>
      <path d="M278 262Q273 337 300 397" stroke="#8e3944" strokeWidth="14"/>
      <path d="M278 262Q273 337 300 397" stroke="#d76154" strokeWidth="10"/>
      <path d="M276 262Q271 337 298 397" stroke="#feb58e" strokeWidth="3"/>
    </g>
    <Labels lines={[['Head', 37, 77, 110, 165, 240], ['Tail', 557, 68, 481, 500, 144], ['Duodenum', 36, 449, 138, 175, 362], ['Pancreatic duct', 559, 382, 416, 351, 214]]}/>
  </g>
}
