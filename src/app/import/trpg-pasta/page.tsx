import type { Metadata } from 'next';
import { TrpgImport } from '@/components/import/TrpgImport';
import { getCurrentUser } from '@/lib/auth';
import { getI18n } from '@/i18n/server';
import { themeOptions } from '@/lib/limited-themes';
import { r2Configured } from '@/lib/r2';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return { title: t.trpgImport.metaTitle, robots: { index: false } };
}

/**
 * Where TRPG Pasta sends a scenario's BGM (src/lib/trpg-import.ts). The songs are in the link's
 * `#` part, read in the browser: this page only says who is asking.
 */
export default async function Page() {
    const user = await getCurrentUser();
    return (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-16">
            <TrpgImport
                member={!!user}
                themes={themeOptions()}
                customAccess={!user ? 'guest' : user.emailVerified ? 'ok' : 'unverified'}
                uploadsAvailable={r2Configured()}
            />
        </div>
    );
}
