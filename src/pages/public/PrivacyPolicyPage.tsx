import React from 'react';

const styles: Record<string, React.CSSProperties> = {
    container: {
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
        color: '#e0e0e0',
        fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        padding: '0',
    },
    header: {
        background: 'rgba(0, 0, 0, 0.3)',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '1.5rem 2rem',
        position: 'sticky' as const,
        top: 0,
        zIndex: 100,
    },
    headerContent: {
        maxWidth: '900px',
        margin: '0 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    logo: {
        fontSize: '1.5rem',
        fontWeight: 700,
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        textDecoration: 'none',
    },
    backLink: {
        color: '#667eea',
        textDecoration: 'none',
        fontSize: '0.9rem',
        transition: 'color 0.2s ease',
    },
    content: {
        maxWidth: '900px',
        margin: '0 auto',
        padding: '3rem 2rem',
    },
    title: {
        fontSize: '2.5rem',
        fontWeight: 700,
        marginBottom: '0.5rem',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
    },
    lastUpdated: {
        color: '#888',
        fontSize: '0.9rem',
        marginBottom: '3rem',
    },
    section: {
        marginBottom: '2.5rem',
    },
    sectionTitle: {
        fontSize: '1.4rem',
        fontWeight: 600,
        color: '#fff',
        marginBottom: '1rem',
        paddingBottom: '0.5rem',
        borderBottom: '1px solid rgba(102, 126, 234, 0.3)',
    },
    paragraph: {
        lineHeight: 1.8,
        marginBottom: '1rem',
        color: '#c0c0c0',
    },
    list: {
        paddingLeft: '1.5rem',
        marginBottom: '1rem',
    },
    listItem: {
        lineHeight: 1.8,
        marginBottom: '0.5rem',
        color: '#c0c0c0',
    },
    contactBox: {
        background: 'rgba(102, 126, 234, 0.1)',
        border: '1px solid rgba(102, 126, 234, 0.3)',
        borderRadius: '12px',
        padding: '1.5rem',
        marginTop: '1rem',
    },
    contactEmail: {
        color: '#667eea',
        textDecoration: 'none',
    },
    footer: {
        textAlign: 'center' as const,
        padding: '2rem',
        borderTop: '1px solid rgba(255, 255, 255, 0.1)',
        color: '#666',
        fontSize: '0.9rem',
    },
};

export const PrivacyPolicyPage: React.FC = () => {
    return (
        <div style={styles.container}>
            <header style={styles.header}>
                <div style={styles.headerContent}>
                    <a href="/" style={styles.logo}>StickerNest</a>
                    <a href="/" style={styles.backLink}>← Back to App</a>
                </div>
            </header>

            <main style={styles.content}>
                <h1 style={styles.title}>Privacy Policy</h1>
                <p style={styles.lastUpdated}>Last updated: January 22, 2026</p>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>1. Introduction</h2>
                    <p style={styles.paragraph}>
                        Welcome to StickerNest ("we," "our," or "us"). We are committed to protecting your privacy
                        and ensuring the security of your personal information. This Privacy Policy explains how we
                        collect, use, disclose, and safeguard your information when you use our canvas and widget
                        platform service.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>2. Information We Collect</h2>
                    <p style={styles.paragraph}>We collect information that you provide directly to us, including:</p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>
                            <strong>Account Information:</strong> Email address, username, and profile information when
                            you create an account.
                        </li>
                        <li style={styles.listItem}>
                            <strong>Content:</strong> Canvases, widgets, stickers, and other content you create or upload.
                        </li>
                        <li style={styles.listItem}>
                            <strong>Integration Data:</strong> When you connect third-party services (such as Notion,
                            Google, or other integrations), we may access data you authorize us to retrieve.
                        </li>
                        <li style={styles.listItem}>
                            <strong>Usage Information:</strong> How you interact with our service, including features
                            used and preferences set.
                        </li>
                        <li style={styles.listItem}>
                            <strong>Device Information:</strong> Browser type, operating system, and device identifiers.
                        </li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>3. How We Use Your Information</h2>
                    <p style={styles.paragraph}>We use the information we collect to:</p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Provide, maintain, and improve our services</li>
                        <li style={styles.listItem}>Process and complete transactions</li>
                        <li style={styles.listItem}>Send you technical notices and support messages</li>
                        <li style={styles.listItem}>Respond to your comments, questions, and requests</li>
                        <li style={styles.listItem}>Enable integrations with third-party services you authorize</li>
                        <li style={styles.listItem}>Monitor and analyze trends and usage</li>
                        <li style={styles.listItem}>Detect, investigate, and prevent fraudulent or unauthorized activity</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>4. Third-Party Integrations</h2>
                    <p style={styles.paragraph}>
                        StickerNest offers integrations with third-party services including Notion, Google, and others.
                        When you connect these services:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>
                            We only access the data you explicitly authorize through OAuth or similar mechanisms.
                        </li>
                        <li style={styles.listItem}>
                            Your data from these services is used solely to provide the functionality you requested.
                        </li>
                        <li style={styles.listItem}>
                            You can disconnect integrations at any time through your account settings.
                        </li>
                        <li style={styles.listItem}>
                            Each third-party service has its own privacy policy that governs your data with them.
                        </li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>5. Data Sharing and Disclosure</h2>
                    <p style={styles.paragraph}>We do not sell, trade, or rent your personal information. We may share your information in the following circumstances:</p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>
                            <strong>With Your Consent:</strong> When you explicitly authorize sharing with other users or services.
                        </li>
                        <li style={styles.listItem}>
                            <strong>Service Providers:</strong> With vendors who assist in operating our service (hosting,
                            analytics, etc.) under strict data protection agreements.
                        </li>
                        <li style={styles.listItem}>
                            <strong>Legal Requirements:</strong> When required by law or to protect our rights and safety.
                        </li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>6. Data Security</h2>
                    <p style={styles.paragraph}>
                        We implement industry-standard security measures to protect your personal information, including:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Encryption of data in transit (HTTPS/TLS)</li>
                        <li style={styles.listItem}>Secure authentication mechanisms</li>
                        <li style={styles.listItem}>Regular security assessments and updates</li>
                        <li style={styles.listItem}>Access controls and monitoring</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>7. Your Rights</h2>
                    <p style={styles.paragraph}>You have the right to:</p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Access and receive a copy of your personal data</li>
                        <li style={styles.listItem}>Correct inaccurate personal data</li>
                        <li style={styles.listItem}>Request deletion of your personal data</li>
                        <li style={styles.listItem}>Object to processing of your personal data</li>
                        <li style={styles.listItem}>Export your data in a portable format</li>
                        <li style={styles.listItem}>Withdraw consent for optional processing</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>8. Data Retention</h2>
                    <p style={styles.paragraph}>
                        We retain your personal information for as long as your account is active or as needed to
                        provide you services. You may request deletion of your account and associated data at any
                        time. Some information may be retained as required by law or for legitimate business purposes.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>9. Children's Privacy</h2>
                    <p style={styles.paragraph}>
                        StickerNest is not intended for children under 13 years of age. We do not knowingly collect
                        personal information from children under 13. If you believe we have collected information
                        from a child under 13, please contact us immediately.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>10. Changes to This Policy</h2>
                    <p style={styles.paragraph}>
                        We may update this Privacy Policy from time to time. We will notify you of any material
                        changes by posting the new Privacy Policy on this page and updating the "Last updated" date.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>11. Contact Us</h2>
                    <p style={styles.paragraph}>
                        If you have any questions about this Privacy Policy or our privacy practices, please contact us:
                    </p>
                    <div style={styles.contactBox}>
                        <p style={styles.paragraph}>
                            <strong>Email:</strong>{' '}
                            <a href="mailto:privacy@stickernest.com" style={styles.contactEmail}>
                                privacy@stickernest.com
                            </a>
                        </p>
                        <p style={styles.paragraph}>
                            <strong>Website:</strong>{' '}
                            <a href="https://stickernest.vercel.app" style={styles.contactEmail}>
                                https://stickernest.vercel.app
                            </a>
                        </p>
                    </div>
                </section>
            </main>

            <footer style={styles.footer}>
                <p>© {new Date().getFullYear()} StickerNest. All rights reserved.</p>
            </footer>
        </div>
    );
};

export default PrivacyPolicyPage;
