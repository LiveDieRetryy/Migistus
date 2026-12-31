import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

type LifecycleStage = 'voting' | 'coming-soon' | 'community-drops';

const stageContent: Record<LifecycleStage, {
  title: string;
  description: string;
  action: string;
  href: string;
}> = {
  voting: {
    title: 'Help choose what launches',
    description: 'Vote for a product during its voting week. Products that reach the threshold move to Coming Soon after Friday.',
    action: 'Explore the first product',
    href: '/voting',
  },
  'coming-soon': {
    title: 'Nothing is waiting to launch yet',
    description: 'Products appear here after earning enough community votes. The preparation window gives members time to review details before the drop.',
    action: 'Vote for the next product',
    href: '/voting',
  },
  'community-drops': {
    title: 'The next drop is still being selected',
    description: 'When a Coming Soon product launches, it appears here for members to pledge toward the community goal.',
    action: 'Go to Voting',
    href: '/voting',
  },
};

export default function LifecycleOnboarding({ stage }: { stage: LifecycleStage }) {
  const content = stageContent[stage];

  return (
    <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-yellow-500/25 bg-yellow-500/5 p-6 text-center">
      <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-yellow-400">
        How MIGISTUS works
      </p>
      <h3 className="text-xl font-bold text-white">{content.title}</h3>
      <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
        {content.description}
      </p>
      <Link
        href={content.href}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-yellow-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-yellow-400"
      >
        {content.action}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
