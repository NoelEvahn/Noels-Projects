// people_props pack registry: people (R6 cast, poses, faces, crowd) + horror props
import { ITEMS as PEOPLE } from '../people/people_items.js';
import { ITEMS as PROPS } from '../props/horror_items.js';
import { ITEMS as DBG } from '../people/dbg_tmp.js';
export const ITEMS = [...PEOPLE, ...PROPS, ...DBG];
