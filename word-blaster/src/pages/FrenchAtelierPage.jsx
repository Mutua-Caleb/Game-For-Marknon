import ExternalAppStage from '../components/ExternalAppStage'
import { EXTERNAL_COMPANION_APPS } from '../data/curriculum'

/**
 * French Study Route — loads directly into the live Clavier Français app
 * (https://mutua-caleb.github.io/French-learning-Game/).
 */
function FrenchAtelierPage() {
  return <ExternalAppStage appConfig={EXTERNAL_COMPANION_APPS.french} />
}

export default FrenchAtelierPage
