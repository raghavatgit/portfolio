import type { Set3 } from '../gl/kit'
import { summit } from './summit'
import { hero } from './hero'
import { stream } from './stream'
import { aegis } from './aegis'
import { nav } from './nav'
import { agro } from './agro'
import { pc } from './pc'
import { ytm } from './ytm'
import { clients } from './clients'
import { rain } from './rain'
import { notes } from './notes'
import { desk } from './desk'
import { contact } from './contact'

/** One set per chapter, in page order. */
export const SETS: (() => Set3)[] = [summit, hero, stream, aegis, nav, agro, pc, ytm, clients, rain, notes, desk, contact]
