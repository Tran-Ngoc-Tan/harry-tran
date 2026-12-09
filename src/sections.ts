import type { ComponentProps, ReactNode } from 'react';
import {
  IntroductionIcon,
  TermsIcon,
  PrinciplesIcon,
  ApproachesIcon,
  PerformanceIcon,
  IttosIcon,
  ProcessesIcon,
  AgileIcon,
  AiIcon,
} from './icons';

export type Section = { docId: string } & (
  | {
      section: false;
    }
  | {
      section: string;
      icon: (props: ComponentProps<'svg'>) => ReactNode;
      name: string;
      path?: string;
    }
);

const SECTIONS: Section[] = [
  // PMBOK 8 topic plugins — each has its own docId & sidebar
  // All share section 'pmbok-8-topics' (not in SECTION_GROUPS → shows as simple dropdown)
  {
    name: 'Introduction to Project Management',
    docId: 'pmbok-8-intro',
    icon: IntroductionIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Project Management Terms',
    docId: 'pmbok-8-terms',
    icon: TermsIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Project Management Principles',
    docId: 'pmbok-8-principles',
    icon: PrinciplesIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Project Approaches',
    docId: 'pmbok-8-approaches',
    icon: ApproachesIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Project Performance Domains',
    docId: 'pmbok-8-performance',
    icon: PerformanceIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Project Common ITTOs',
    docId: 'pmbok-8-ittos',
    icon: IttosIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Project Processes',
    docId: 'pmbok-8-processes',
    icon: ProcessesIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'Agile Mindset and Leadership',
    docId: 'pmbok-8-agile',
    icon: AgileIcon,
    section: 'pmbok-8-topics',
  },
  {
    name: 'AI in Project Management',
    docId: 'pmbok-8-ai',
    icon: AiIcon,
    section: 'pmbok-8-topics',
  },
];

export type SectionsGroup = {
  name: string;
  section: string;
  description?: string;
  className?: string;
};

const SECTION_GROUPS: SectionsGroup[][] = [];

export { SECTIONS, SECTION_GROUPS };
