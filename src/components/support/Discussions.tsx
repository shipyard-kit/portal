'use client';

import { useLanguage } from '../../i18n/LanguageProvider';

export default function Discussions() {
    const { language } = useLanguage();
    const repo = process.env.NEXT_PUBLIC_GISCUS_REPO;
    if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return null;
    return (
        <a id="comments" href={`https://github.com/${repo}/discussions`} target="_blank" rel="noopener noreferrer">
            {language === 'zh' ? '在 GitHub 参与讨论' : 'Join the discussion on GitHub'}
        </a>
    );
}
