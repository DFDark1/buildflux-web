import Link from 'next/link';
import type { ComponentProps } from 'react';

/** A link inside the site. */
export const Go = (props: ComponentProps<typeof Link>) => <Link {...props} />;
