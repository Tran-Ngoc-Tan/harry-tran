import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useRouteContext from '@docusaurus/useRouteContext';
import { SECTIONS, SECTION_GROUPS } from '../sections';

export function useSectionMenu() {
  const { siteConfig } = useDocusaurusContext();
  const enabledDocs = (siteConfig.customFields?.enabledDocs ?? {}) as Record<
    string,
    boolean
  >;
  const activeSections = SECTIONS.filter(
    (item) => enabledDocs[item.docId] !== false,
  );
  const routeContext = useRouteContext();
  const docId = routeContext.plugin.id;

  const currentSection = activeSections.find(
    (item) => item.docId === docId,
  )?.section;

  if (currentSection) {
    for (const sections of SECTION_GROUPS) {
      if (sections.some((section) => section.section === currentSection)) {
        return {
          docId,
          currentSection,
          groups: sections.map((section) => {
            return {
              ...section,
              docs: activeSections.filter(
                (item) => item.section === section.section,
              ),
            };
          }),
        };
      }
    }

    return {
      docId,
      currentSection,
      sections: activeSections.filter(
        (section) => section.section === currentSection,
      ),
    };
  }

  return { docId };
}
