import { useState } from 'react'
import { BODY_PART_LABELS, type BodyPartId } from '../data/diseases'
import { Brain, Kidneys, Pancreas } from './Viscera'

const plates = {
  lungs: [Lungs, 'Front view · branching airways', 'Trachea divides into two main bronchi, one entering each lung.', 'https://www.nhlbi.nih.gov/health/lungs/breathing-benefits'],
  heart: [Heart, 'Front view · surface vessels', 'The aorta arches above the heart. Surface arteries branch over the ventricles.', 'https://www.nhlbi.nih.gov/health/heart/anatomy'],
  brain: [Brain, 'Left side · external anatomy', 'The cerebellum lies below the back of the cerebrum, behind the brainstem.', 'https://www.hopkinsmedicine.org/health/conditions-and-diseases/anatomy-of-the-brain'],
  kidneys: [Kidneys, 'Paired view · one kidney in section', 'A section through one kidney shows the inner structures leading to the ureter.', 'https://training.seer.cancer.gov/anatomy/urinary/components/kidney.html'],
  pancreas: [Pancreas, 'Front view · pancreas and duodenum', 'The head of the pancreas sits in the curve of the duodenum. Its tail extends toward the spleen.', 'https://www.training.seer.cancer.gov/biliary/anatomy/'],
} as const
export const plateOrgans = Object.keys(plates) as BodyPartId[]

export function OrganPlate({ organ }: { organ: BodyPartId }) {
  const [labels, setLabels] = useState(true)
  const [zoom, setZoom] = useState(false)
  const [Drawing, caption, description, source] = plates[organ as keyof typeof plates]
  return <>
    <div className="plate-scroll" data-zoom={zoom} data-labels={labels} tabIndex={zoom ? 0 : undefined}>
      <svg viewBox="0 0 600 500" role="img" aria-label={BODY_PART_LABELS[organ] + '. ' + description} strokeLinejoin="round" strokeLinecap="round">
        <defs>
          <marker id="label-tip" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="4" markerHeight="4"><circle cx="3" cy="3" r="3" fill="#254b54" stroke="#fffaf0" strokeWidth="1"/></marker>
          <radialGradient id="tissue" cx=".35" cy=".32" r=".8">
            <stop stopColor="#f4c2aa"/><stop offset=".42" stopColor="#da8b79"/><stop offset=".82" stopColor="#af5f5c"/><stop offset="1" stopColor="#803e48"/>
          </radialGradient>
          <linearGradient id="cartilage"><stop stopColor="#947e71"/><stop offset=".3" stopColor="#fff5df"/><stop offset=".7" stopColor="#e7d7ba"/><stop offset="1" stopColor="#967f70"/></linearGradient>
          <linearGradient id="aorta"><stop stopColor="#813b40"/><stop offset=".4" stopColor="#db7563"/><stop offset=".7" stopColor="#bc544b"/><stop offset="1" stopColor="#813b40"/></linearGradient>
          <linearGradient id="pulmonary"><stop stopColor="#416377"/><stop offset=".42" stopColor="#8cb4bc"/><stop offset="1" stopColor="#3d5a6c"/></linearGradient>
          <filter id="vellum" colorInterpolationFilters="sRGB">
            <feTurbulence baseFrequency=".34 .48" numOctaves="3" seed="7" stitchTiles="stitch"/>
            <feColorMatrix values="0 0 0 0 .26  0 0 0 0 .09  0 0 0 0 .07  2.7 0 0 0 -.99"/>
          </filter>
          <pattern id="hatch" width="90" height="90" patternUnits="userSpaceOnUse">
            <rect width="90" height="90" filter="url(#vellum)"/>
          </pattern>
          <filter id="soft"><feGaussianBlur stdDeviation="3"/></filter>
          <filter id="relief" x="-25%" y="-25%" width="150%" height="155%">
            <feDropShadow dx="2" dy="4" stdDeviation="3" floodColor="#451222" floodOpacity=".48"/>
          </filter>
          <radialGradient id="edge" cx=".43" cy=".4" r=".63" fx=".31" fy=".36">
            <stop stopColor="#fff1c9" stopOpacity=".48"/><stop offset=".46" stopColor="#ffb894" stopOpacity=".05"/>
            <stop offset=".8" stopColor="#661933" stopOpacity=".25"/><stop offset="1" stopColor="#430c23" stopOpacity=".74"/>
          </radialGradient>
        </defs>
        <g style={{ filter: 'drop-shadow(2px 6px 5px #26393626)' }}><Drawing/></g>
      </svg>
    </div>
    <div className="figure-tools">
      <div>
        <button aria-pressed={labels} onClick={() => setLabels(!labels)}>{labels ? 'Hide labels' : 'Show labels'}</button>
        <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? 'Fit drawing' : 'Enlarge'}</button>
      </div>
      <small>{caption} · <a href={source} target="_blank" rel="noreferrer">Anatomy source ↗</a></small>
    </div>
  </>
}

function Label({ x, y, end, line, text }: { x: number; y: number; end?: boolean; line: string; text: string }) {
  return <g className="plate-labels" fill="#193c47">
    <path d={line} markerEnd="url(#label-tip)" stroke="#254b54" strokeWidth="1.4" fill="none"/>
    <text x={x} y={y} textAnchor={end ? 'end' : 'start'} fontSize="17" fontWeight="600">{text}</text>
  </g>
}

const rightLung = 'M252 89 C223 61 179 119 147 171 Q103 245 98 331 C94 369 92 407 108 414 C127 424 161 394 209 390 C244 387 269 389 268 364 C262 317 279 273 268 227 C261 179 279 118 252 89Z'
const leftLung = 'M348 88 C381 62 429 128 453 169 C491 230 501 289 503 369 C505 424 484 428 462 413 C436 396 389 393 371 392 Q338 392 345 372 C357 355 373 344 363 322 C335 290 318 260 333 222 C341 178 321 110 348 88Z'

function Lungs() {
  return <>
    <defs>
      <path id="right-lung" d={rightLung}/><path id="left-lung" d={leftLung}/>
      <clipPath id="lobes"><use href="#right-lung"/><use href="#left-lung"/></clipPath>
      <path id="fissures" d="M146 249 Q203 258 274 246 M118 217 Q167 277 267 362 M481 220 Q417 303 340 371"/>
      <pattern id="pleura" width="46" height="51" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
        <path d="M0 17L8 21L22 13L26 0M22 13L37 22L46 17M8 21L6 36L22 43L33 37L37 22M22 43L26 51M6 36L0 41M33 37L46 41" fill="none" stroke="#702138" strokeWidth=".7"/>
        <path d="M9 23L21 15M9 35L19 40M23 15L35 23M35 35L44 39" stroke="#fff2cb" strokeWidth="1.1"/>
      </pattern>
    </defs>
    {[rightLung, leftLung].map(d => <g key={d}>
      <path d={d} fill="url(#tissue)" stroke="#753c43" strokeWidth="2"/>
      <path d={d} fill="url(#edge)"/>
      <path d={d} fill="url(#pleura)" opacity=".27"/>
      <path d={d} fill="url(#hatch)" opacity=".23"/>
    </g>)}
    <g clipPath="url(#lobes)" fill="none">
      <use href="#fissures" stroke="#57102b" strokeWidth="10" opacity=".48" filter="url(#soft)"/>
      <use href="#fissures" stroke="#ffdcbb" strokeWidth="3" transform="translate(0 -3)" opacity=".64"/>
      <use href="#fissures" stroke="#6a2737" strokeWidth="2.4"/>
    </g>
    {[false,true].map(flip => <g key={String(flip)} transform={flip ? 'translate(600 0) scale(-1 1)' : undefined}>
      <g fill="none" stroke="#ffebc8">
        <path d="M120 362Q121 237 193 148T248 106" opacity=".36" strokeWidth="8" filter="url(#soft)"/>
        <path d="M107 365Q104 268 157 176M172 157Q214 88 243 95M114 383L116 392" strokeWidth="2.7" opacity=".79"/>
      </g>
      <g fill="none" filter="url(#relief)">
        {[flip ? 'M300 178 Q280 206 240 222 Q216 231 205 262 L177 330' : 'M300 178 Q268 218 240 228 Q216 237 205 262 L177 330',
          'M242 222 Q202 202 199 163 M211 247 Q178 239 151 252 M192 295 Q213 306 224 335',
          'M209 196 L230 157 M202 178 L181 165 M220 207 L177 208 161 186 M196 245 L180 224 M159 250 L134 273 M187 245 L152 273 M190 299 L153 308 134 338 M177 329 L187 365 M178 324 L145 365 M216 317 L231 300 M223 334 L212 362',
          'M228 159 L226 129 M228 160 L245 145 M198 165 L210 139 M182 166 L173 182 M166 191 L149 200 M192 211 L169 226 M151 252 L139 241 M158 268 L145 290 M156 308 L141 299 M163 304 L158 286 M146 319 L117 330 M134 339 L125 366 M147 363 L148 385 M187 364 L179 378 M207 311 L223 288 M231 300 L231 281 M226 306 L233 317 M224 333 L227 355 M213 359 L202 370'
        ].map((d,i) => <g key={d}>
          <path d={d} stroke="#784848" strokeWidth={[24,13,7,3.5][i]}/>
          <path d={d} stroke="#f7e6c9" strokeWidth={[19,10,5,2][i]}/>
          <path d={d} stroke="#a8765a" strokeLinecap="butt" strokeDasharray="1.4 5" strokeWidth={[17,9,4,1][i]} opacity=".74"/>
          <path d={d} stroke="#fff7d6" strokeWidth={[5,3,1.5,.6][i]} opacity=".85" transform={i < 2 ? 'translate(-2 -1)' : undefined}/>
        </g>)}
      </g>
    </g>)}
    <path d="M283 45 Q300 39 317 45 L314 169 Q316 180 332 190 L321 210 Q305 191 300 193 Q295 191 279 210 L268 190 Q284 180 286 169 Z" fill="url(#cartilage)" stroke="#8e6757" strokeWidth="1.7"/>
    <path d="M291 47L293 167" fill="none" stroke="#fff7dd" strokeWidth="5" opacity=".7"/>
    {Array.from({length:17},(_,i) => <path key={i} d={`M286 ${48 + 7.8*i}q14 5 28 0`} fill="none" stroke="#877367" strokeWidth="2"/>)}
    <Label x={48} y={61} text="Trachea" line="M48 70H226L289 89"/>
    <Label x={554} end y={62} text="Main bronchus" line="M554 71H414L324 194"/>
    <Label x={59} y={464} text="Right lung" line="M59 442H132L159 382"/>
    <Label x={541} end y={464} text="Left lung" line="M541 442H464L441 382"/>
  </>
}

function Heart() {
  const muscle = 'M136 224Q154 167 226 193C245 210 280 220 320 202Q375 174 412 230C463 293 451 422 421 442C380 464 223 382 178 344Q111 290 136 224Z'
  return <>
    <defs>
      <clipPath id="myocardium"><path d={muscle}/></clipPath>
      <radialGradient id="wall" cx=".32" cy=".3" r=".77">
        <stop stopColor="#ffbb91"/><stop offset=".45" stopColor="#d6735e"/>
        <stop offset=".83" stopColor="#993746"/><stop offset="1" stopColor="#661e32"/>
      </radialGradient>
    </defs>
    <g stroke="#7a3d40" strokeWidth="2" fill="url(#aorta)">
      <path d="M259 109L238 53Q252 46 266 48L282 100M296 102L303 40Q319 39 325 48L317 100M332 110L354 59Q370 58 377 70L351 129"/>
      <path d="M232 231C203 142 228 86 295 83Q373 78 379 179L342 191Q332 123 302 138C278 147 281 173 297 209Z"/>
    </g>
    <g stroke="#365565" strokeWidth="2" fill="url(#pulmonary)">
      <path d="M160 220L157 94Q182 86 202 95L210 226Z"/>
      <path d="M260 174L132 151L126 185L256 209Z"/>
      <path d="M163 280L162 360Q188 369 214 349L214 283Z"/>
    </g>
    <path d="M342 181L420 159L429 182L363 207L441 196L446 220L370 242Z" fill="url(#aorta)" stroke="#803d41" strokeWidth="2"/>
    <g fill="none">
      <path d="M246 152Q264 86 323 104Q355 115 360 164M169 102L171 152M252 59L265 94M311 50L308 83M363 68L348 100" stroke="#fff0cc" strokeWidth="6" opacity=".49" filter="url(#soft)"/>
      <path d="M246 132Q254 110 276 103M308 98Q328 98 340 111M168 101L169 141M248 62L257 84M309 48L306 77" stroke="#ffe2bd" strokeWidth="2.7" opacity=".75"/>
    </g>
    <path d={muscle} fill="url(#wall)" stroke="#73383c" strokeWidth="2"/>
    <g clipPath="url(#myocardium)">
      <path d="M314 240C365 205 413 215 433 278Q475 400 421 442C370 393 389 333 314 240" fill="url(#wall)"/>
      <path d="M159 305Q233 277 245 222Q298 294 336 241C323 294 404 357 403 425Q239 403 159 305" fill="url(#edge)"/>
      <g fill="none">
        {Array.from({length:38},(_,i) => <path key={i} d={`M${158+i*3.8} 195 q${-56+i} ${110-i} ${51+i*2.7} ${184+i*1.6} M${308+i*3.4} 208 q${98-i} 96 ${99-i} 232`} stroke={i%3 ? '#6a263a' : '#ffecba'} opacity=".21" strokeWidth={i%3 ? 1 : 1.8}/>)}
        <path d="M165 301Q216 291 248 220M347 225C247 273 376 293 371 382L412 433" stroke="#5a1230" strokeWidth="19" opacity=".51" filter="url(#soft)"/>
        <path d="M181 311Q230 303 252 253M327 254Q399 232 421 290M334 327Q369 356 380 398" stroke="#ffcb86" strokeWidth="10" opacity=".61" filter="url(#soft)"/>
        <path d="M143 243Q136 264 151 284M209 302Q244 280 257 258M368 235Q400 232 414 262" stroke="#fff4d2" strokeWidth="4" opacity=".6"/>
      </g>
      <path d={muscle} fill="url(#hatch)" opacity=".26"/>
    </g>
    <g filter="url(#relief)">
    <path d="M251 252Q252 208 297 177Q348 135 409 132L423 162Q350 174 329 228L311 252Z" fill="url(#pulmonary)" stroke="#365565" strokeWidth="2"/>
    <path d="M151 231Q151 164 210 181Q238 189 243 229L214 216Q163 216 151 231M323 217Q382 169 412 230Q360 203 343 247Z" fill="url(#tissue)" stroke="#7d4041" strokeWidth="2"/>
    <path d="M260 239Q304 165 403 142M161 206Q173 178 207 191" stroke="#f8fbe5" fill="none" opacity=".49" strokeWidth="6" filter="url(#soft)"/>
    <path d="M274 221Q313 177 350 165M369 157L402 146M162 205Q174 185 192 190" stroke="#f4ffeb" fill="none" opacity=".66" strokeWidth="2.6"/>
    </g>
    <g fill="none" filter="url(#relief)">
      {['M332 232 Q291 261 321 288 C368 338 357 396 412 429 M249 218Q237 260 168 295L182 339',
        'M315 244Q355 255 398 243 M317 282Q249 296 229 341 M347 329Q403 311 425 346 M362 372Q302 381 274 341 M215 263L226 316 M197 278L173 250 M376 399L411 378',
        'M356 249L378 273 M381 247Q399 278 408 278 M287 291L258 267 M263 302L270 338 M246 317L209 336 M383 324L411 301 M399 351L407 327 M305 365L326 343 M313 371L295 386 M225 301L206 308 M385 394L401 410'
      ].map((d,i) => <g key={d}>
        <path d={d} stroke="#723937" strokeWidth={[10,6,3][i]}/>
        <path d={d} stroke="#d27058" strokeWidth={[6,3.5,1.5][i]}/>
        <path d={d} stroke="#ffbd92" strokeWidth={[1.8,1,.5][i]}/>
      </g>)}
      <path d="M311 233C269 281 340 290 359 384L394 428M340 332L295 349M181 294L237 253" stroke="#365469" strokeWidth="5"/>
      <path d="M311 232C269 280 340 289 359 383L394 427M340 331L295 348M181 293L237 252" stroke="#8ec6d1" strokeWidth="2"/>
    </g>
    <Label x={37} y={57} text="Aorta" line="M37 66H147L255 116"/>
    <Label x={578} end y={100} text="Pulmonary artery" line="M578 109H450L379 155"/>
    <Label x={25} y={402} text="Right ventricle" line="M25 380H185L289 330"/>
    <Label x={579} end y={456} text="Left ventricle" line="M579 435H469L401 357"/>
  </>
}
