import ExternalAppStage from '../components/ExternalAppStage'
import { EXTERNAL_COMPANION_APPS } from '../data/curriculum'

/**
 * English Study Route — loads directly into the live LexiType Quest app
 * (https://mutua-caleb.github.io/Comprehension-Learning/).
 */
function ReadingStudioPage() {
  return <ExternalAppStage appConfig={EXTERNAL_COMPANION_APPS.english} />
}

export default ReadingStudioPage
