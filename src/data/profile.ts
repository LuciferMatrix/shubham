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
  audioSrc: '/samples/own/song.m4a',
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
    "Hey, I'm Shubham — I love building things that feel sharp, minimal, and alive on screen.",
    'Late-night coding, clean interfaces, music on loop, and figuring out how things work under the hood are kind of my comfort zone.',
    'Always curious, always experimenting — just mixing a bit of philosophy with code.',
  ],
} as const

export const SKILLS: SkillItem[] = [
  { label: 'Reverse engineering' },
  { label: 'ImGui development' },
  { label: 'Windows tools', detail: 'C++ and C#' },
  { label: 'Websites', detail: 'TypeScript' },
]
