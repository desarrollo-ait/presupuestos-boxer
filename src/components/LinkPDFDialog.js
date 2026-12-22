/**
 * Diálogo que genera y muestra los links de visualización del PDF.
 * Uso: <LinkPDFDialog open={!!data} getData={async () => pdfData} onClose={...} />
 */

import React, { useEffect, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box,
  TextField, IconButton, CircularProgress, Alert, Typography, Tooltip
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { generarLinksPDF } from '../services/pdfGenerator';

const LinkPDFDialog = ({ open, getData, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [links, setLinks] = useState([]);
  const [error, setError] = useState(null);
  const [copiado, setCopiado] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true); setLinks([]); setError(null); setCopiado(null);
    (async () => {
      try {
        const data = await getData();
        const result = await generarLinksPDF(data);
        if (cancelled) return;
        if (result.success) setLinks(result.links);
        else setError(result.error);
      } catch (e) {
        if (!cancelled) setError(e?.message || 'No se pudo generar el link');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const copiar = async (url, idx) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = url; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
    }
    setCopiado(idx);
    setTimeout(() => setCopiado(c => (c === idx ? null : c)), 2000);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 600 }}>Link de visualización</DialogTitle>
      <DialogContent>
        {loading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 2 }}>
            <CircularProgress size={22} />
            <Typography variant="body2">Generando link…</Typography>
          </Box>
        )}
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
        {!loading && links.length > 0 && (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              El cliente lo abre en el navegador sin descargar el archivo.
              {links.length > 1 && ' Hay un link por cada plan.'}
            </Typography>
            {links.map((l, idx) => (
              <Box key={l.url} sx={{ mb: 1.5 }}>
                {links.length > 1 && <Typography variant="caption" sx={{ fontWeight: 600 }}>{l.planNombre}</Typography>}
                <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                  <TextField fullWidth size="small" value={l.url} InputProps={{ readOnly: true }}
                    onFocus={e => e.target.select()} />
                  <Tooltip title={copiado === idx ? '¡Copiado!' : 'Copiar'}>
                    <IconButton onClick={() => copiar(l.url, idx)} color={copiado === idx ? 'success' : 'default'}>
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Abrir">
                    <IconButton component="a" href={l.url} target="_blank" rel="noopener noreferrer">
                      <OpenInNewIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
            ))}
          </>
        )}
      </DialogContent>
      <DialogActions>
        {links.length > 1 && (
          <Button onClick={() => copiar(links.map(l => `${l.planNombre}: ${l.url}`).join('\n'), 'all')}>
            {copiado === 'all' ? '¡Copiados!' : 'Copiar todos'}
          </Button>
        )}
        <Button onClick={onClose} variant="outlined">Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
};

export default LinkPDFDialog;
