import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSubscription } from '../hooks/useSubscription';
import { Shield, Eye, Monitor, Copy, Printer, Camera, Globe, Clock, Calendar } from 'lucide-react';
import type { DRMSettings as DRMSettingsType } from '../lib/drmController';

interface DRMSettingsProps {
    initialSettings?: Partial<DRMSettingsType>;
    onChange?: (settings: DRMSettingsType) => void;
}

const DRMSettings: React.FC<DRMSettingsProps> = ({ initialSettings, onChange }) => {
    const { t } = useTranslation('dashboard');
    const navigate = useNavigate();
    const { isFeatureLocked } = useSubscription();
    const isLocked = isFeatureLocked('view_print_limits');

    const [settings, setSettings] = useState<DRMSettingsType>({
        maxViews: initialSettings?.maxViews ?? null,
        maxUniqueDevices: initialSettings?.maxUniqueDevices ?? null,
        preventCopy: initialSettings?.preventCopy ?? false,
        preventPrint: initialSettings?.preventPrint ?? false,
        preventDownload: initialSettings?.preventDownload ?? false,
        preventScreenshot: initialSettings?.preventScreenshot ?? false,
        requireWatermark: initialSettings?.requireWatermark ?? false,
        watermarkText: initialSettings?.watermarkText ?? '',
        watermarkOpacity: initialSettings?.watermarkOpacity ?? 0.3,
        watermarkPosition: initialSettings?.watermarkPosition ?? 'diagonal',
        accessExpiresAt: initialSettings?.accessExpiresAt ?? null,
        allowedCountries: initialSettings?.allowedCountries ?? [],
        blockedCountries: initialSettings?.blockedCountries ?? [],
        allowedDaysOfWeek: initialSettings?.allowedDaysOfWeek ?? [],
        allowedHoursStart: initialSettings?.allowedHoursStart ?? null,
        allowedHoursEnd: initialSettings?.allowedHoursEnd ?? null
    });

    const updateSetting = <K extends keyof DRMSettingsType>(key: K, value: DRMSettingsType[K]) => {
        if (isLocked) return;
        const newSettings = { ...settings, [key]: value };
        setSettings(newSettings);
        onChange?.(newSettings);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', opacity: isLocked ? 0.7 : 1, pointerEvents: isLocked ? 'none' : 'auto' }}>
            {isLocked && (
                <div style={{
                    padding: '1rem',
                    background: '#fef2f2',
                    border: '1px solid #fee2e2',
                    borderRadius: '12px',
                    color: '#991b1b',
                    fontSize: '0.875rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    pointerEvents: 'auto' // Allow clicking upgrade even if container is disabled
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Shield size={18} color="#dc2626" />
                        <span>{t('drm.lockedNotice')}</span>
                    </div>
                    <button
                        onClick={() => navigate('/pricing')}
                        style={{
                            padding: '0.5rem 1rem',
                            background: '#dc2626',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {t('drm.upgradeNow')}
                    </button>
                </div>
            )}
            {/* View & Device Limits */}
            <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#111827', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Eye size={20} color="#4f46e5" />
                    {t('drm.accessLimits')}
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {/* Max Views */}
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                            {t('drm.maxViews')}
                        </label>
                        <input
                            type="number"
                            placeholder={t('drm.unlimited')}
                            value={settings.maxViews ?? ''}
                            onChange={(e) => updateSetting('maxViews', e.target.value ? parseInt(e.target.value) : null)}
                            style={{
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                outline: 'none'
                            }}
                            min="1"
                        />
                        <p style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                            {t('drm.maxViewsDesc')}
                        </p>
                    </div>

                    {/* Max Devices */}
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                            {t('drm.maxDevices')}
                        </label>
                        <input
                            type="number"
                            placeholder={t('drm.unlimited')}
                            value={settings.maxUniqueDevices ?? ''}
                            onChange={(e) => updateSetting('maxUniqueDevices', e.target.value ? parseInt(e.target.value) : null)}
                            style={{
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                outline: 'none'
                            }}
                            min="1"
                        />
                        <p style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                            {t('drm.maxDevicesDesc')}
                        </p>
                    </div>
                </div>
            </div>

            {/* Protection Features */}
            <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#111827', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Shield size={20} color="#4f46e5" />
                    {t('drm.protectionFeatures')}
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {[
                        { key: 'preventCopy', icon: <Copy size={16} />, label: t('drm.preventCopy'), desc: t('drm.preventCopyDesc') },
                        { key: 'preventPrint', icon: <Printer size={16} />, label: t('drm.preventPrint'), desc: t('drm.preventPrintDesc') },
                        { key: 'preventDownload', icon: <Monitor size={16} />, label: t('drm.preventDownload'), desc: t('drm.preventDownloadDesc') },
                        { key: 'preventScreenshot', icon: <Camera size={16} />, label: t('drm.preventScreenshot'), desc: t('drm.preventScreenshotDesc') }
                    ].map(({ key, icon, label, desc }) => (
                        <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', background: 'white', borderRadius: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ color: '#6b7280' }}>{icon}</div>
                                <div>
                                    <div style={{ fontSize: '0.875rem', fontWeight: '600', color: '#111827' }}>{label}</div>
                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{desc}</div>
                                </div>
                            </div>
                            <label className="toggle-switch">
                                <input
                                    type="checkbox"
                                    checked={settings[key as keyof DRMSettingsType] as boolean}
                                    onChange={(e) => updateSetting(key as any, e.target.checked)}
                                />
                                <span className="toggle-slider"></span>
                            </label>
                        </div>
                    ))}
                </div>
            </div>

            {/* Watermark Settings */}
            <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#111827', margin: 0 }}>
                        {t('drm.watermarkHeading')}
                    </h3>
                    <label className="toggle-switch">
                        <input
                            type="checkbox"
                            checked={settings.requireWatermark}
                            onChange={(e) => updateSetting('requireWatermark', e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                    </label>
                </div>

                {settings.requireWatermark && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                                Watermark Text
                            </label>
                            <input
                                type="text"
                                placeholder="CONFIDENTIAL"
                                value={settings.watermarkText}
                                onChange={(e) => updateSetting('watermarkText', e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.625rem',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '8px',
                                    outline: 'none'
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                                Opacity: {Math.round((settings.watermarkOpacity ?? 0.3) * 100)}%
                            </label>
                            <input
                                type="range"
                                min="10"
                                max="100"
                                value={(settings.watermarkOpacity ?? 0.3) * 100}
                                onChange={(e) => updateSetting('watermarkOpacity', parseInt(e.target.value) / 100)}
                                style={{ width: '100%' }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                                Position
                            </label>
                            <select
                                value={settings.watermarkPosition}
                                onChange={(e) => updateSetting('watermarkPosition', e.target.value as any)}
                                style={{
                                    width: '100%',
                                    padding: '0.625rem',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '8px',
                                    outline: 'none'
                                }}
                            >
                                <option value="diagonal">Diagonal (Repeating)</option>
                                <option value="center">Center</option>
                                <option value="bottom">Bottom</option>
                                <option value="top">Top</option>
                            </select>
                        </div>
                    </div>
                )}
            </div>

            {/* Time Restrictions */}
            <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#111827', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Clock size={20} color="#4f46e5" />
                    Time Restrictions
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {/* Expiration Date */}
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                            Access Expires At
                        </label>
                        <input
                            type="datetime-local"
                            value={settings.accessExpiresAt ? new Date(settings.accessExpiresAt).toISOString().slice(0, 16) : ''}
                            onChange={(e) => updateSetting('accessExpiresAt', e.target.value ? new Date(e.target.value) : null)}
                            style={{
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                outline: 'none'
                            }}
                        />
                    </div>

                    {/* Hours */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                                Start Hour (24h)
                            </label>
                            <input
                                type="number"
                                placeholder="00"
                                min="0"
                                max="23"
                                value={settings.allowedHoursStart ?? ''}
                                onChange={(e) => updateSetting('allowedHoursStart', e.target.value ? parseInt(e.target.value) : null)}
                                style={{
                                    width: '100%',
                                    padding: '0.625rem',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '8px',
                                    outline: 'none'
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                                End Hour (24h)
                            </label>
                            <input
                                type="number"
                                placeholder="23"
                                min="0"
                                max="23"
                                value={settings.allowedHoursEnd ?? ''}
                                onChange={(e) => updateSetting('allowedHoursEnd', e.target.value ? parseInt(e.target.value) : null)}
                                style={{
                                    width: '100%',
                                    padding: '0.625rem',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '8px',
                                    outline: 'none'
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Geographic Restrictions */}
            <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#111827', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Globe size={20} color="#4f46e5" />
                    Geographic Restrictions
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                            Allowed Countries (comma-separated, e.g., US,GB,CA)
                        </label>
                        <input
                            type="text"
                            placeholder="Leave empty to allow all countries"
                            value={settings.allowedCountries?.join(',') ?? ''}
                            onChange={(e) => updateSetting('allowedCountries', e.target.value ? e.target.value.split(',').map(c => c.trim()) : [])}
                            style={{
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                outline: 'none'
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                            Blocked Countries (comma-separated)
                        </label>
                        <input
                            type="text"
                            placeholder="e.g., CN,RU"
                            value={settings.blockedCountries?.join(',') ?? ''}
                            onChange={(e) => updateSetting('blockedCountries', e.target.value ? e.target.value.split(',').map(c => c.trim()) : [])}
                            style={{
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                outline: 'none'
                            }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DRMSettings;
