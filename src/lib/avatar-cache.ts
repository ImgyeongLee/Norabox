import { addCacheTag, dangerouslyDeleteByTag } from '@vercel/functions';

// Avatar responses stay in Vercel's CDN for a year (see /api/users/[id]/avatar). A new upload gets a
// new URL, but the CDN would keep serving the old image at the old URL to anyone who has it. So every
// cached copy of a user's avatar carries this tag, and replacing or removing the image, or deleting the
// account, drops them all. Outside Vercel both calls do nothing.

const avatarTag = (userId: string) => `avatar:${userId}`;

/** Tags the avatar response being served, so purgeAvatar() can drop it from the CDN later. */
export const tagAvatar = (userId: string) => addCacheTag(avatarTag(userId));

/**
 * Drops every cached copy of a user's avatar, every version, from the CDN right away. Call it after
 * the image in S3 has changed or been deleted. A failure is logged, not thrown: the change itself has
 * already happened and is not undone.
 */
export async function purgeAvatar(userId: string) {
    await dangerouslyDeleteByTag(avatarTag(userId)).catch((e) =>
        console.error('[avatar] CDN purge failed', e),
    );
}
