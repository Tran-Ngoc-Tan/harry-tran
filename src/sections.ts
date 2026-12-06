import type { ComponentProps, ReactNode } from 'react';
import {
  ReactIcon,
  AngularIcon,
  AndroidIcon,
  AppleIcon,
  FlutterIcon,
  HTMLIcon,
  JSIcon,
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
  {
    name: 'React',
    docId: 'react',
    icon: ReactIcon,
    section: 'web-prebuilt',
  },
  {
    name: 'JavaScript',
    docId: 'javascript',
    icon: JSIcon,
    section: 'web-prebuilt',
  },

  // Plugin SDKs
  // - web
  {
    name: 'Javascript',
    docId: 'plugin-sdk',
    icon: JSIcon,
    section: 'plugin-sdk',
  },

  // Web SDKs
  // - web-ui-kit
  {
    name: 'Web Components',
    docId: 'project-performance-domains',
    icon: HTMLIcon,
    section: 'web-ui-kit',
  },
  {
    name: 'React UI Kit',
    docId: 'project-management-principles',
    icon: ReactIcon,
    section: 'web-ui-kit',
  },
  {
    name: 'Angular UI Kit',
    docId: 'project-approaches',
    icon: AngularIcon,
    section: 'web-ui-kit',
  },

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
  // Mobile SDKs
  {
    name: 'Android Core',
    docId: 'android-core',
    icon: AndroidIcon,
    section: 'mobile-core',
  },
  {
    name: 'iOS Core',
    docId: 'ios-core',
    icon: AppleIcon,
    section: 'mobile-core',
  },
  {
    name: 'Flutter Core',
    docId: 'flutter-core',
    icon: FlutterIcon,
    section: 'mobile-core',
  },
  {
    name: 'React Native Core',
    docId: 'rn-core',
    icon: ReactIcon,
    section: 'mobile-core',
  },
  {
    name: 'Android',
    docId: 'android',
    icon: AndroidIcon,
    section: 'mobile-ui-kit',
  },
  {
    name: 'iOS',
    docId: 'ios',
    icon: AppleIcon,
    section: 'mobile-ui-kit',
  },
  {
    name: 'Flutter',
    docId: 'flutter',
    icon: FlutterIcon,
    section: 'mobile-ui-kit',
  },
  {
    name: 'React Native',
    docId: 'react-native',
    icon: ReactIcon,
    section: 'mobile-ui-kit',
  },
];

export type SectionsGroup = {
  name: string;
  section: string;
  description?: string;
  className?: string;
};

const SECTION_GROUPS: SectionsGroup[][] = [
  [
    {
      name: 'UI Kit',
      section: 'web-prebuilt',
      className: 'deprecated-badge',
    },
  ],
  [
    {
      name: 'UI Kit',
      section: 'web-ui-kit',
      description:
        'Use our pre-built UI components as a base to build on top of.',
    },
  ],
  [
    {
      name: 'UI Kit',
      section: 'mobile-ui-kit',
      description: 'Use our pre-built mobile UI Kit SDK, ready to go',
    },
    {
      name: 'Core SDK',
      section: 'mobile-core',
      description: 'Build your own UI from scratch, use our low level APIs.',
    },
  ],
  [
    {
      name: 'Plugin SDK for Web',
      section: 'plugin-sdk',
      description: 'Build real-time collaborative apps using Dyte.',
    },
  ],
];

export { SECTIONS, SECTION_GROUPS };
