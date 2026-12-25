import React from 'react';
import { useHistory } from '@docusaurus/router';
import clsx from 'clsx';
import useGlobalData from '@docusaurus/useGlobalData';

import SectionsMenu from '../SectionsMenu';
import { useSectionMenu } from '../../lib/useSectionMenu';
import styles from './styles.module.css';

function getPrettyPath(path) {
  return path.slice(-1) === '/' ? path.slice(0, -1) : path;
}

export default function SidebarMenu() {
  const router = useHistory();
  const data = useSectionMenu();
  const { docId, currentSection, sections, groups } = data;

  const globalData = useGlobalData();
  const allDocs = globalData['docusaurus-plugin-content-docs'];

  if (!sections && !groups) return null;

  // Identify the selected dropdown value: match docId of current plugin
  const getSelectedValue = (items) => {
    const match = items.find((item) => item.docId === docId);
    return match ? match.docId : (items[0]?.docId ?? docId);
  };

  // Navigate to the first doc of the selected plugin
  const handleSectionChange = (selectedDocId) => {
    if (selectedDocId === docId) return;
    const selectedSectionDocs = allDocs[selectedDocId]?.versions[0]?.docs;
    if (selectedSectionDocs?.length) {
      router.push(getPrettyPath(selectedSectionDocs[0].path));
    }
  };

  if (sections) {
    return (
      <div className={styles.container}>
        <SectionsMenu
          value={getSelectedValue(sections)}
          values={sections}
          onValueChange={handleSectionChange}
          triggerClassName={styles.sectionsMenu}
        />
      </div>
    );
  }

  return (
    <div className={clsx('sidebar-menu', styles.multiSectionContainer)}>
      {groups.map((group) => {
        const { name, docs, description, className } = group;

        const isCurrentSection = currentSection === group.section;

        const navigateToFirstSection = () =>
          handleSectionChange(docs[0].docId);

        return (
          <div
            className={clsx(
              styles.section,
              isCurrentSection && styles.sectionActive,
            )}
            key={group.name}
          >
            {isCurrentSection ? (
              <>
                <div className={clsx(styles.label, className)}>{name}</div>
                <div>
                  <div className={styles.row}>
                    <SectionsMenu
                      value={getSelectedValue(docs)}
                      values={docs}
                      onValueChange={handleSectionChange}
                      triggerClassName={styles.sectionsMenu}
                    />
                  </div>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="w-full cursor-pointer border-0 bg-transparent p-0 text-left"
                onClick={navigateToFirstSection}
              >
                <div className={clsx(styles.label, className)}>{name}</div>
                <div>
                  <p className={styles.description}>{description}</p>
                </div>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
