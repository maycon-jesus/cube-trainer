import { mergeLanguages } from "~~/lib/translator/helpers"
import cube222 from "./2x2x2"
import cube333 from "./3x3x3"
import sq1 from "./sq1"
import general from "./general"

export default mergeLanguages(general, cube222, cube333, sq1)