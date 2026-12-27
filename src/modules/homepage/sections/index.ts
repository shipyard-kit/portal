import {
  createHomepageSectionRegistry,
  type AnyHomepageSectionDefinition,
  type HomepageSectionRegistry,
} from "../registry";
import { architectureLayersSection } from "./ArchitectureLayersSection";
import { faqHairlineSection } from "./FaqHairlineSection";
import { goalFinderSection } from "./GoalFinderSection";
import { heroOrbitSection } from "./HeroOrbitSection";
import { productCatalogSection } from "./ProductCatalogSection";
import { verifyStripSection } from "./VerifyStripSection";

export const BUILTIN_HOMEPAGE_SECTIONS: readonly AnyHomepageSectionDefinition[] =
  [
    heroOrbitSection,
    goalFinderSection,
    architectureLayersSection,
    productCatalogSection,
    verifyStripSection,
    faqHairlineSection,
  ];

export function createDefaultHomepageSectionRegistry(): HomepageSectionRegistry {
  return createHomepageSectionRegistry(BUILTIN_HOMEPAGE_SECTIONS);
}

export {
  heroOrbitSection,
  goalFinderSection,
  architectureLayersSection,
  productCatalogSection,
  verifyStripSection,
  faqHairlineSection,
};
export { extractGoalFinderItemIds } from "./GoalFinderSection";
