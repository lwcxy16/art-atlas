import React from 'react';
import { useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { useI18n } from '../i18n/I18nContext';

interface HeaderProps {
  children?: React.ReactNode;
  theme: 'light' | 'dark';
  onThemeToggle: () => void;
  onLogoClick?: () => void;
}

export default function Header({ children, theme, onThemeToggle, onLogoClick }: HeaderProps) {
  const navigate = useNavigate();
  const { t, toggleLang } = useI18n();

  function handleLogoClick() {
    if (onLogoClick) {
      onLogoClick();
    } else {
      navigate('/');
    }
  }

  return (
    <header className="header">
      <div className="header-brand">
        <button className="header-logo" onClick={handleLogoClick}>
          <span className="header-logo__line">ART</span>
          <span className="header-logo__line">ATLAS</span>
        </button>
      </div>
      {children && <div className="header-content">{children}</div>}
      <div className="header-spacer" />
      <button className="theme-toggle" onClick={toggleLang}>
        <span style={{ fontSize: 12, fontWeight: 600 }}>{t('lang.switch')}</span>
      </button>
      <ThemeToggle theme={theme} onToggle={onThemeToggle} />
    </header>
  );
}
