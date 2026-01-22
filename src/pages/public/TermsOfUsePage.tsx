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
    highlight: {
        background: 'rgba(102, 126, 234, 0.1)',
        border: '1px solid rgba(102, 126, 234, 0.3)',
        borderRadius: '12px',
        padding: '1.5rem',
        marginTop: '1rem',
        marginBottom: '1rem',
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

export const TermsOfUsePage: React.FC = () => {
    return (
        <div style={styles.container}>
            <header style={styles.header}>
                <div style={styles.headerContent}>
                    <a href="/" style={styles.logo}>StickerNest</a>
                    <a href="/" style={styles.backLink}>← Back to App</a>
                </div>
            </header>

            <main style={styles.content}>
                <h1 style={styles.title}>Terms of Use</h1>
                <p style={styles.lastUpdated}>Last updated: January 22, 2026</p>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>1. Acceptance of Terms</h2>
                    <p style={styles.paragraph}>
                        By accessing or using StickerNest ("the Service"), you agree to be bound by these Terms of Use
                        ("Terms"). If you do not agree to these Terms, please do not use the Service. We reserve the
                        right to modify these Terms at any time, and your continued use of the Service constitutes
                        acceptance of any changes.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>2. Description of Service</h2>
                    <p style={styles.paragraph}>
                        StickerNest is a digital canvas and widget platform that allows users to:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Create and customize interactive canvases</li>
                        <li style={styles.listItem}>Add widgets, stickers, and other visual elements</li>
                        <li style={styles.listItem}>Connect and integrate with third-party services</li>
                        <li style={styles.listItem}>Share creations with others</li>
                        <li style={styles.listItem}>Collaborate on shared canvases</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>3. Account Registration</h2>
                    <p style={styles.paragraph}>
                        To use certain features of the Service, you must register for an account. You agree to:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Provide accurate, current, and complete information during registration</li>
                        <li style={styles.listItem}>Maintain and promptly update your account information</li>
                        <li style={styles.listItem}>Keep your password secure and confidential</li>
                        <li style={styles.listItem}>Accept responsibility for all activities under your account</li>
                        <li style={styles.listItem}>Notify us immediately of any unauthorized use of your account</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>4. User Content</h2>
                    <p style={styles.paragraph}>
                        You retain ownership of content you create on StickerNest ("User Content"). By using the Service, you grant us a limited license to:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Host, store, and display your User Content</li>
                        <li style={styles.listItem}>Share your User Content according to your sharing settings</li>
                        <li style={styles.listItem}>Process your User Content to provide the Service</li>
                    </ul>
                    <p style={styles.paragraph}>
                        You are solely responsible for your User Content and represent that you have all necessary
                        rights to share it on our platform.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>5. Prohibited Conduct</h2>
                    <p style={styles.paragraph}>You agree not to:</p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>Use the Service for any illegal purpose or in violation of any laws</li>
                        <li style={styles.listItem}>Upload content that is harmful, offensive, or violates others' rights</li>
                        <li style={styles.listItem}>Attempt to gain unauthorized access to the Service or other accounts</li>
                        <li style={styles.listItem}>Interfere with or disrupt the Service or its infrastructure</li>
                        <li style={styles.listItem}>Use automated means to access the Service without permission</li>
                        <li style={styles.listItem}>Impersonate others or misrepresent your affiliation</li>
                        <li style={styles.listItem}>Share malware, viruses, or harmful code</li>
                        <li style={styles.listItem}>Harvest user data without consent</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>6. Third-Party Integrations</h2>
                    <p style={styles.paragraph}>
                        StickerNest offers integrations with third-party services (such as Notion, Google, etc.).
                        When using these integrations:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>You authorize us to access data from these services on your behalf</li>
                        <li style={styles.listItem}>Your use of third-party services is subject to their respective terms</li>
                        <li style={styles.listItem}>We are not responsible for third-party service performance or policies</li>
                        <li style={styles.listItem}>You can revoke integration access at any time</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>7. Intellectual Property</h2>
                    <p style={styles.paragraph}>
                        The Service and its original content (excluding User Content), features, and functionality
                        are owned by StickerNest and are protected by copyright, trademark, and other intellectual
                        property laws. Our trademarks and trade dress may not be used without prior written permission.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>8. Widgets and Custom Code</h2>
                    <p style={styles.paragraph}>
                        StickerNest allows users to create and share custom widgets. By creating widgets:
                    </p>
                    <ul style={styles.list}>
                        <li style={styles.listItem}>You retain ownership of your widget code and designs</li>
                        <li style={styles.listItem}>You grant others permission to use widgets you share publicly</li>
                        <li style={styles.listItem}>You are responsible for ensuring your widgets do not harm users</li>
                        <li style={styles.listItem}>We may remove widgets that violate these Terms</li>
                    </ul>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>9. Disclaimer of Warranties</h2>
                    <div style={styles.highlight}>
                        <p style={styles.paragraph}>
                            THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND,
                            EXPRESS OR IMPLIED. WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED,
                            SECURE, OR ERROR-FREE.
                        </p>
                    </div>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>10. Limitation of Liability</h2>
                    <p style={styles.paragraph}>
                        To the maximum extent permitted by law, StickerNest shall not be liable for any indirect,
                        incidental, special, consequential, or punitive damages, or any loss of profits or revenues,
                        whether incurred directly or indirectly, or any loss of data, use, goodwill, or other
                        intangible losses.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>11. Termination</h2>
                    <p style={styles.paragraph}>
                        We may terminate or suspend your account and access to the Service immediately, without
                        prior notice, for conduct that we believe violates these Terms or is harmful to other users
                        or us. Upon termination, your right to use the Service will cease immediately.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>12. Governing Law</h2>
                    <p style={styles.paragraph}>
                        These Terms shall be governed by and construed in accordance with applicable laws, without
                        regard to conflict of law principles. Any disputes arising from these Terms or the Service
                        shall be resolved through binding arbitration or in courts of competent jurisdiction.
                    </p>
                </section>

                <section style={styles.section}>
                    <h2 style={styles.sectionTitle}>13. Contact Information</h2>
                    <p style={styles.paragraph}>
                        If you have any questions about these Terms, please contact us:
                    </p>
                    <div style={styles.highlight}>
                        <p style={styles.paragraph}>
                            <strong>Email:</strong>{' '}
                            <a href="mailto:legal@stickernest.com" style={styles.contactEmail}>
                                legal@stickernest.com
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

export default TermsOfUsePage;
