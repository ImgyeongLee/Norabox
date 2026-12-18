import type { Metadata } from 'next';
import Link from '@/components/AppLink';
import { redirect } from 'next/navigation';
import { LuLock } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { ThemeStudio } from '@/components/theme/ThemeStudio';
import { getI18n } from '@/i18n/server';
import { getCurrentUser } from '@/lib/auth';
import { r2Configured } from '@/lib/r2';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return { title: t.meta.myThemes };
}

/**
 * The member's saved room themes: open one, change it and save it again, make new ones, delete
 * them (the same editor as when making a room). Members with a confirmed email only.
 */
export default async function MyThemesPage() {
    const [user, { t }] = await Promise.all([getCurrentUser(), getI18n()]);
    if (!user) redirect('/login?next=/themes');
    const ct = t.customTheme;

    return (
        <div className="mx-auto max-w-6xl px-4 py-10">
            <h1 className="text-3xl font-bold">{t.myThemes.title}</h1>
            <p className="mt-1 max-w-2xl muted">{t.myThemes.lead}</p>
            {user.emailVerified ? (
                <ThemeStudio uploadsAvailable={r2Configured()} />
            ) : (
                <div className="card mt-8 flex flex-wrap items-center gap-3 p-6">
                    <Icon as={LuLock} className="size-5 text-lime/60" />
                    <p className="flex-1">{ct.lockedUnverified}</p>
                    <Link href="/verify-email/pending" className="btn-secondary">
                        {ct.verify}
                    </Link>
                </div>
            )}
        </div>
    );
}
