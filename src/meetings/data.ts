import { collection, orderBy, query } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import type { Meeting } from './meeting'

export const useMeetings = () => useLiveQuery<Meeting>(query(collection(db, 'meetings'), orderBy('date')), [])
