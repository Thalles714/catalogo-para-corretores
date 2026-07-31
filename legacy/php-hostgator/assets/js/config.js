/**
 * Configuração pública (JS) — Piauí Tratores
 * Espelha includes/config.php. Troque o número em UM lugar: aqui e no PHP.
 * Formato: somente dígitos com DDI (ex.: 5586999999999).
 */
window.PIAUI_CONFIG = {
  /** TODO: trocar pelo número real da revenda */
  WHATSAPP_NUMBER: '5500000000000',

  DEFAULT_MESSAGE: 'Olá! Gostaria de saber mais sobre as máquinas disponíveis.',

  /**
   * @param {string} [productName]
   * @returns {string}
   */
  whatsappUrl(productName) {
    const message = productName
      ? `Olá! Tenho interesse no produto: ${productName}. Pode me passar mais informações?`
      : this.DEFAULT_MESSAGE;
    return `https://wa.me/${this.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  },
};
