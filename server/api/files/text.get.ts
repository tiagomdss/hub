import {filesOperation} from '../../utils/files-storage'
import {filesWriter} from '../../utils/files-mutations'
export default defineEventHandler(event=>filesOperation(event,'list',filesWriter.text))
