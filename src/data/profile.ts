export interface SocialLink {
  label: string
  href: string
  brand: string
  icon: 'discord' | 'github'
}

export interface SkillItem {
  label: string
  detail?: string
}

export const PROFILE = {
  name: 'Shubham',
  bio: 'In the end, it was never about who loved more\n- it was always about who pretended better ♪',
  badge: 'Early',
  discordUserId: '369593286303678465',
  discordAvatar: 'https://cdn.discordapp.com/embed/avatars/2.png',
  audioSrc: `${import.meta.env.BASE_URL}samples/own/song.m4a`,
  initialViews: 69420,
  footerUrl: 'https://lucifermatrix.github.io/sam-portfolio/',
  reportUrl: 'https://discord.gg/9f7TaaAPqD',
} as const

export const SOCIAL_LINKS: SocialLink[] = [
  {
    label: 'Join Artemis ✞',
    href: 'https://discord.gg/9f7TaaAPqD',
    brand: '#7a86ff',
    icon: 'discord',
  },
  {
    label: 'GitHub',
    href: 'https://github.com/LuciferMatrix',
    brand: 'var(--text)',
    icon: 'github',
  },
]

export const ABOUT_ME = {
  heading: 'About me',
  paragraphs: [
    "I'm Shubham — running mostly on backchodi, loud music, and zero patience for boring people.",
    'Daily routine? Irritating humans just enough to keep things interesting, messing with randoms for the plot, and disappearing when it gets too peaceful.',
    'Take nothing too seriously, pretend like nothing bothers me, and enjoy the chaos. HeHeHe.',
  ],
} as const

export const SKILLS: SkillItem[] = [
  { label: 'Backchodi' },
  { label: 'Irritating Humans' },
  { label: 'Fuck Randoms' },
  { label: 'HeHeHe' },
]
