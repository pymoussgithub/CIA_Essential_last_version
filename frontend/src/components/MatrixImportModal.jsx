import React, { useState, useRef, useEffect } from 'react'
import { colors, fonts, radius, spacing, shadows, transitions } from '../theme'
import { API_URL } from '../config'

/** Message utilisateur quand la base SQLite n'est pas alignée avec l'app (ex. après une mise à jour). */
function formatMatrixImportError(detail) {
  const raw = String(detail || '').trim()
  if (/foreign key constraint failed/i.test(raw)) {
    return (
      'La base de données n\'est pas synchronisée avec l\'application. ' +
      'Fermez complètement le logiciel (fenêtre principale et icône dans la barre des tâches si besoin), ' +
      'relancez-le, puis réessayez l\'import Matrix.'
    )
  }
  return raw || 'Une erreur est survenue lors de l\'importation'
}

function MatrixImportModal({ isOpen, onClose, semaine, onSuccess, currentElevesCount = 0 }) {
  const [step, setStep] = useState('confirm') // 'confirm' | 'uploading' | 'processing' | 'success' | 'error'
  const [selectedFile, setSelectedFile] = useState(null)
  const [error, setError] = useState(null)
  const [importResult, setImportResult] = useState(null)
  const [importMode, setImportMode] = useState(null) // 'add' | 'reset'
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (isOpen) console.log('[MatrixImportModal] currentElevesCount:', currentElevesCount)
  }, [isOpen])

  const handleFileSelect = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (event) => {
    const file = event.target.files[0]
    if (file) {
      // Vérifier que c'est un fichier Excel
      const validExtensions = ['.xlsx', '.xls']
      const fileName = file.name.toLowerCase()
      const isValid = validExtensions.some(ext => fileName.endsWith(ext))

      if (!isValid) {
        setError('Veuillez sélectionner un fichier Excel (.xlsx ou .xls)')
        setSelectedFile(null) // Reset selectedFile for invalid files
        return
      }

      setSelectedFile(file)
      setError(null)
    } else {
      setSelectedFile(null)
    }
  }

  const handleConfirmImport = async () => {
    if (!selectedFile) {
      setError('Veuillez sélectionner un fichier Matrix')
      return
    }

    if (currentElevesCount > 0 && !importMode) {
      setError('Veuillez sélectionner un mode d\'import')
      return
    }

    setStep('uploading')
    setError(null)

    try {
      // 1. Lire le fichier en base64
      const base64 = await window.electron.readFileBase64(selectedFile.path)

      setStep('processing')

      // 2. Envoyer à l'API
      const response = await fetch(`${API_URL}/semaines/${semaine.id}/import-matrix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_base64: base64,
          mode: importMode ?? 'add'  // 'add' or 'reset'
        })
      })

      if (!response.ok) {
        let detail = `Erreur HTTP: ${response.status}`
        try {
          const errBody = await response.json()
          if (errBody?.detail) detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail)
        } catch { /* ignore */ }
        throw new Error(formatMatrixImportError(detail))
      }

      const result = await response.json()
      setImportResult(result)
      setStep('success')

    } catch (err) {
      console.error('Erreur lors de l\'import:', err)
      setError(formatMatrixImportError(err.message))
      setStep('error')
    }
  }

  const handleRetry = () => {
    setStep('confirm')
    setError(null)
    setSelectedFile(null)
    setImportResult(null)
    setImportMode(null)
  }

  const handleCancel = () => {
    // Si on ferme depuis l'étape succès, recharger les données
    if (step === 'success') {
      onSuccess()
    }

    setStep('confirm')
    setError(null)
    setSelectedFile(null)
    setImportResult(null)
    setImportMode(null)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      fontFamily: fonts.family
    }}>
      <div style={{
        backgroundColor: colors.cardBg,
        borderRadius: radius.large,
        boxShadow: shadows.large,
        maxWidth: '500px',
        width: '90%',
        maxHeight: '80vh',
        display: 'flex',
        flexDirection: 'column',
        animation: 'modalSlideIn 0.2s ease-out'
      }}>
        {/* Header */}
        <div style={{
          padding: `${spacing.lg} ${spacing.xl}`,
          borderBottom: `1px solid ${colors.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <h2 style={{
            margin: 0,
            fontSize: fonts.sizes.title,
            fontWeight: fonts.weights.bold,
            color: colors.textPrimary
          }}>
            📊 Importer Matrix
          </h2>
          <button
            onClick={handleCancel}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '20px',
              cursor: 'pointer',
              color: colors.grey,
              padding: '4px',
              borderRadius: radius.small,
              transition: transitions.fast
            }}
            onMouseEnter={(e) => e.target.style.backgroundColor = colors.pageBg}
            onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div style={{
          padding: spacing.xl,
          flex: 1,
          overflowY: 'auto'
        }}>
          {step === 'confirm' && (
            <div>
              {/* Info banner - different based on nb_eleves */}
              {currentElevesCount > 0 ? (
                <div style={{
                  backgroundColor: '#fef3c7',
                  border: '1px solid #d97706',
                  borderRadius: radius.medium,
                  padding: spacing.lg,
                  marginBottom: spacing.lg
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: spacing.sm,
                    fontSize: fonts.sizes.medium,
                    fontWeight: fonts.weights.bold,
                    color: '#92400e'
                  }}>
                    📦 {currentElevesCount} élèves déjà présents pour cette semaine
                  </div>
                </div>
              ) : (
                <div style={{
                  backgroundColor: colors.successBg,
                  border: `1px solid ${colors.success}`,
                  borderRadius: radius.medium,
                  padding: spacing.lg,
                  marginBottom: spacing.lg
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: spacing.sm,
                    marginBottom: spacing.sm
                  }}>
                    <span style={{ fontSize: '20px' }}>ℹ️</span>
                    <span style={{
                      fontSize: fonts.sizes.medium,
                      fontWeight: fonts.weights.bold,
                      color: colors.success
                    }}>
                      Aucun élève importé pour cette semaine
                    </span>
                  </div>
                  <div style={{
                    fontSize: fonts.sizes.normal,
                    color: colors.textSecondary
                  }}>
                    Les élèves du fichier Matrix seront ajoutés automatiquement.
                  </div>
                </div>
              )}

              {/* Mode selector - only show if nb_eleves > 0 */}
              {currentElevesCount > 0 && (
                <div style={{ marginBottom: spacing.lg }}>
                  <label style={{
                    display: 'block',
                    fontSize: fonts.sizes.normal,
                    fontWeight: fonts.weights.bold,
                    color: colors.textPrimary,
                    marginBottom: spacing.md
                  }}>
                    Choisir le mode d'import
                  </label>

                  <div style={{
                    display: 'flex',
                    gap: '12px',
                    marginBottom: spacing.lg
                  }}>
                    {/* Option A - Add/Update */}
                    <div
                      onClick={() => setImportMode('add')}
                      style={{
                        flex: 1,
                        border: `2px solid ${importMode === 'add' ? colors.accent : '#cbd5e1'}`,
                        borderRadius: '10px',
                        padding: '14px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        backgroundColor: importMode === 'add' ? '#eff6ff' : 'white'
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: spacing.sm,
                        marginBottom: spacing.sm
                      }}>
                        <span style={{ fontSize: '28px' }}>➕</span>
                        <span style={{
                          fontSize: fonts.sizes.medium,
                          fontWeight: fonts.weights.bold,
                          color: importMode === 'add' ? colors.accent : colors.textPrimary
                        }}>
                          Ajouter / Mettre à jour
                        </span>
                      </div>
                      <div style={{
                        fontSize: fonts.sizes.small,
                        color: colors.textSecondary,
                        lineHeight: '1.4'
                      }}>
                        Les nouveaux élèves seront ajoutés. Les élèves existants auront leurs infos mises à jour si elles ont changé.
                      </div>
                    </div>

                    {/* Option B - Reset */}
                    <div
                      onClick={() => setImportMode('reset')}
                      style={{
                        flex: 1,
                        border: `2px solid ${importMode === 'reset' ? colors.error : '#cbd5e1'}`,
                        borderRadius: '10px',
                        padding: '14px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        backgroundColor: importMode === 'reset' ? '#fef2f2' : 'white'
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: spacing.sm,
                        marginBottom: spacing.sm
                      }}>
                        <span style={{ fontSize: '28px' }}>🔄</span>
                        <span style={{
                          fontSize: fonts.sizes.medium,
                          fontWeight: fonts.weights.bold,
                          color: importMode === 'reset' ? colors.error : colors.textPrimary
                        }}>
                          Réinitialiser et réimporter
                        </span>
                      </div>
                      <div style={{
                        fontSize: fonts.sizes.small,
                        color: colors.textSecondary,
                        lineHeight: '1.4',
                        marginBottom: spacing.sm
                      }}>
                        Tous les élèves et classes de cette semaine seront supprimés avant l'import. Repart de zéro.
                      </div>
                      <div style={{
                        fontSize: fonts.sizes.small,
                        color: colors.error,
                        fontWeight: fonts.weights.bold
                      }}>
                        ⚠️ Action irréversible
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* File Selection */}
              <div style={{ marginBottom: spacing.lg }}>
                <label style={{
                  display: 'block',
                  fontSize: fonts.sizes.normal,
                  fontWeight: fonts.weights.bold,
                  color: colors.textPrimary,
                  marginBottom: spacing.sm
                }}>
                  Sélectionner le fichier Matrix
                </label>


                <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'center' }}>
                  <button
                    onClick={async () => {
                      try {
                        const filePath = await window.electron.selectMatrixFile()
                        if (filePath) {
                          // Extraire le nom du fichier depuis le chemin
                          const fileName = filePath.split(/[/\\]/).pop()
                          // Vérifier que c'est un fichier Excel
                          const validExtensions = ['.xlsx', '.xls']
                          const isValid = validExtensions.some(ext => fileName.toLowerCase().endsWith(ext))

                          if (!isValid) {
                            setError('Veuillez sélectionner un fichier Excel (.xlsx ou .xls)')
                            setSelectedFile(null)
                            return
                          }

                          setSelectedFile({ path: filePath, name: fileName })
                          setError(null)
                        }
                      } catch (err) {
                        setError('Erreur lors de la sélection du fichier')
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: `${spacing.md} ${spacing.lg}`,
                      backgroundColor: colors.pageBg,
                      border: `2px dashed ${colors.border}`,
                      borderRadius: radius.medium,
                      cursor: 'pointer',
                      fontSize: fonts.sizes.normal,
                      color: colors.textSecondary,
                      transition: transitions.fast,
                      textAlign: 'center'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.borderColor = colors.accent
                      e.target.style.backgroundColor = colors.buttonHover
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.borderColor = colors.border
                      e.target.style.backgroundColor = colors.pageBg
                    }}
                  >
                    📎 {selectedFile ? selectedFile.name : 'Cliquez pour sélectionner un fichier'}
                  </button>
                </div>

                {selectedFile && (
                  <div style={{
                    marginTop: spacing.sm,
                    padding: spacing.sm,
                    backgroundColor: colors.successBg,
                    borderRadius: radius.small,
                    fontSize: fonts.sizes.small,
                    color: colors.success,
                    display: 'flex',
                    alignItems: 'center',
                    gap: spacing.sm
                  }}>
                    <span>✅</span>
                    <span>Fichier sélectionné : {selectedFile.name}</span>
                  </div>
                )}
              </div>

              {error && (
                <div style={{
                  padding: spacing.md,
                  backgroundColor: colors.errorBg,
                  border: `1px solid ${colors.error}`,
                  borderRadius: radius.medium,
                  marginBottom: spacing.lg,
                  display: 'flex',
                  alignItems: 'center',
                  gap: spacing.sm
                }}>
                  <span style={{ color: colors.error }}>⚠️</span>
                  <span style={{
                    fontSize: fonts.sizes.normal,
                    color: colors.error
                  }}>
                    {error}
                  </span>
                </div>
              )}
            </div>
          )}

          {(step === 'uploading' || step === 'processing') && (
            <div style={{ textAlign: 'center', padding: spacing.xl }}>
              <div style={{
                width: '48px',
                height: '48px',
                border: `4px solid ${colors.accent}`,
                borderTop: '4px solid transparent',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 16px'
              }} />
              <div style={{
                fontSize: fonts.sizes.large,
                fontWeight: fonts.weights.bold,
                color: colors.textPrimary,
                marginBottom: spacing.sm
              }}>
                {step === 'uploading' ? 'Lecture du fichier...' : 'Importation en cours...'}
              </div>
              <div style={{
                fontSize: fonts.sizes.normal,
                color: colors.textSecondary
              }}>
                Veuillez patienter, cette opération peut prendre quelques instants.
              </div>
            </div>
          )}

          {step === 'success' && importResult && (
            <div style={{ textAlign: 'center', padding: spacing.xl }}>
              <div style={{
                width: '64px',
                height: '64px',
                backgroundColor: colors.success,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                fontSize: '32px'
              }}>
                ✓
              </div>
              <div style={{
                fontSize: fonts.sizes.large,
                fontWeight: fonts.weights.bold,
                color: colors.success,
                marginBottom: spacing.sm
              }}>
                Importation réussie !
              </div>
              <div style={{
                fontSize: fonts.sizes.normal,
                color: colors.textSecondary,
                marginBottom: spacing.lg
              }}>
                {importMode === 'reset'
                  ? `${importResult.inserted} élèves importés (semaine réinitialisée)`
                  : `${importResult.inserted} élèves ajoutés ou mis à jour`
                }
              </div>
            </div>
          )}

          {step === 'error' && (
            <div style={{ textAlign: 'center', padding: spacing.xl }}>
              <div style={{
                width: '64px',
                height: '64px',
                backgroundColor: colors.error,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                fontSize: '32px',
                color: 'white'
              }}>
                ✕
              </div>
              <div style={{
                fontSize: fonts.sizes.large,
                fontWeight: fonts.weights.bold,
                color: colors.error,
                marginBottom: spacing.sm
              }}>
                Erreur lors de l'importation
              </div>
              <div style={{
                fontSize: fonts.sizes.normal,
                color: colors.textSecondary,
                marginBottom: spacing.lg
              }}>
                {error || 'Une erreur inattendue s\'est produite'}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: `${spacing.lg} ${spacing.xl}`,
          borderTop: `1px solid ${colors.border}`,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: spacing.sm,
          flexShrink: 0
        }}>
          {step === 'confirm' && (
            <>
              <button
                onClick={handleCancel}
                style={{
                  padding: `${spacing.sm} ${spacing.lg}`,
                  backgroundColor: 'transparent',
                  border: `1px solid ${colors.border}`,
                  borderRadius: radius.medium,
                  cursor: 'pointer',
                  fontSize: fonts.sizes.normal,
                  color: colors.textSecondary,
                  transition: transitions.fast
                }}
                onMouseEnter={(e) => e.target.style.backgroundColor = colors.pageBg}
                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmImport}
                disabled={currentElevesCount > 0 ? (!selectedFile || !importMode) : !selectedFile}
                style={{
                  padding: `${spacing.sm} ${spacing.lg}`,
                  backgroundColor: (currentElevesCount > 0 ? (selectedFile && importMode) : selectedFile) ? colors.accent : colors.grey,
                  border: 'none',
                  borderRadius: radius.medium,
                  cursor: (currentElevesCount > 0 ? (selectedFile && importMode) : selectedFile) ? 'pointer' : 'not-allowed',
                  fontSize: fonts.sizes.normal,
                  fontWeight: fonts.weights.bold,
                  color: 'white',
                  transition: transitions.fast
                }}
                onMouseEnter={(e) => {
                  if ((currentElevesCount > 0 ? (selectedFile && importMode) : selectedFile)) e.target.style.backgroundColor = '#1d4ed8'
                }}
                onMouseLeave={(e) => {
                  if ((currentElevesCount > 0 ? (selectedFile && importMode) : selectedFile)) e.target.style.backgroundColor = colors.accent
                }}
              >
                Importer
              </button>
            </>
          )}

          {step === 'success' && (
            <button
              onClick={handleCancel}
              style={{
                padding: `${spacing.sm} ${spacing.lg}`,
                backgroundColor: colors.success,
                border: 'none',
                borderRadius: radius.medium,
                cursor: 'pointer',
                fontSize: fonts.sizes.normal,
                fontWeight: fonts.weights.bold,
                color: 'white',
                transition: transitions.fast
              }}
              onMouseEnter={(e) => e.target.style.backgroundColor = '#15803d'}
              onMouseLeave={(e) => e.target.style.backgroundColor = colors.success}
            >
              OK
            </button>
          )}

          {step === 'error' && (
            <>
              <button
                onClick={handleCancel}
                style={{
                  padding: `${spacing.sm} ${spacing.lg}`,
                  backgroundColor: 'transparent',
                  border: `1px solid ${colors.border}`,
                  borderRadius: radius.medium,
                  cursor: 'pointer',
                  fontSize: fonts.sizes.normal,
                  color: colors.textSecondary,
                  transition: transitions.fast
                }}
                onMouseEnter={(e) => e.target.style.backgroundColor = colors.pageBg}
                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
              >
                Fermer
              </button>
              <button
                onClick={handleRetry}
                style={{
                  padding: `${spacing.sm} ${spacing.lg}`,
                  backgroundColor: colors.accent,
                  border: 'none',
                  borderRadius: radius.medium,
                  cursor: 'pointer',
                  fontSize: fonts.sizes.normal,
                  fontWeight: fonts.weights.bold,
                  color: 'white',
                  transition: transitions.fast
                }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#1d4ed8'}
                onMouseLeave={(e) => e.target.style.backgroundColor = colors.accent}
              >
                Réessayer
              </button>
            </>
          )}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes modalSlideIn {
            from {
              opacity: 0;
              transform: scale(0.9) translateY(-20px);
            }
            to {
              opacity: 1;
              transform: scale(1) translateY(0);
            }
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `
      }} />
    </div>
  )
}

export default MatrixImportModal