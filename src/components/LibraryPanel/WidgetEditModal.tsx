import React, { useState, useEffect } from 'react';
import { X, Save, Trash2, AlertTriangle } from 'lucide-react';
import { useLibraryStore } from '../../state/useLibraryStore';
import styles from './WidgetPreviewModal.module.css'; // Reusing modal styles

interface WidgetEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    widgetId: string | null;
    widgetName?: string;
}

export const WidgetEditModal: React.FC<WidgetEditModalProps> = ({
    isOpen,
    onClose,
    widgetId,
    widgetName,
}) => {
    const [note, setNote] = useState('');
    const [isDeprecated, setIsDeprecated] = useState(false);

    const getWidgetNote = useLibraryStore(s => s.getWidgetNote);
    const saveWidgetNote = useLibraryStore(s => s.saveWidgetNote);

    useEffect(() => {
        if (isOpen && widgetId) {
            const savedData = getWidgetNote(widgetId);
            if (savedData) {
                setNote(savedData.note);
                setIsDeprecated(savedData.isDeprecated);
            } else {
                setNote('');
                setIsDeprecated(false);
            }
        }
    }, [isOpen, widgetId, getWidgetNote]);

    const handleSave = () => {
        if (widgetId) {
            saveWidgetNote(widgetId, note, isDeprecated);
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div
                className={styles.modal}
                style={{ maxWidth: 400 }}
                onClick={e => e.stopPropagation()}
            >
                <div className={styles.header}>
                    <h2 className={styles.title}>Edit Widget Settings</h2>
                    <button className={styles.closeButton} onClick={onClose}>
                        <X size={18} />
                    </button>
                </div>

                <div className={styles.content} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>
                        Settings for <strong style={{ color: '#fff' }}>{widgetName}</strong>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <label style={{ fontSize: 12, fontWeight: 500, color: 'rgba(255,255,255,0.6)' }}>
                            Notes
                        </label>
                        <textarea
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Add notes about changes you want to make..."
                            style={{
                                width: '100%',
                                minHeight: 100,
                                padding: 12,
                                background: 'rgba(255,255,255,0.05)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: 6,
                                color: '#fff',
                                fontSize: 13,
                                resize: 'vertical',
                                outline: 'none',
                            }}
                        />
                    </div>

                    <div
                        onClick={() => setIsDeprecated(!isDeprecated)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: 12,
                            background: isDeprecated ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255,255,255,0.05)',
                            border: `1px solid ${isDeprecated ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255,255,255,0.1)'}`,
                            borderRadius: 6,
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                        }}
                    >
                        <div style={{
                            width: 18,
                            height: 18,
                            borderRadius: 4,
                            border: `2px solid ${isDeprecated ? '#ef4444' : 'rgba(255,255,255,0.3)'}`,
                            background: isDeprecated ? '#ef4444' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s ease'
                        }}>
                            {isDeprecated && <X size={12} color="#fff" strokeWidth={3} />}
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 500, color: isDeprecated ? '#ef4444' : '#fff' }}>
                                Mark as Deprecated
                            </div>
                            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 2 }}>
                                Flag this widget for deletion or depreciation
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.footer}>
                    <button
                        className={styles.button}
                        style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.1)' }}
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button
                        className={`${styles.button} ${styles.buttonPrimary}`}
                        onClick={handleSave}
                        style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                        <Save size={14} />
                        Save Changes
                    </button>
                </div>
            </div>
        </div>
    );
};
