// "Mi perfil" de Cliente, Delivery y Comercio (un solo controlador, el formulario cambia según el rol).
import * as accountService from '../../services/accountService.js';
import { formAction } from '../../utils/webForm.js';

export const profileLocals = async (req) => ({
  title: 'Mi perfil',
  profile: await accountService.getProfile(req.currentUser.id),
});

export const show = async (req, res) => res.render('shared/profile', await profileLocals(req));

export const update = formAction('shared/profile', profileLocals, async (req, res) => {
  await accountService.updateProfile(req.currentUser.id, req.body, req.filePath);
  req.flash('success', 'Perfil actualizado correctamente.');
  res.redirect(`${req.currentUser.home}/profile`);
});
