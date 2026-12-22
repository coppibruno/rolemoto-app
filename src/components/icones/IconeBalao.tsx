/**
 * Balão redondo de comentar/mensagem. O `chat_bubble` da fonte tem cantos retos e
 * destoa do coração e do avião; a classe da fonte fica para herdar tamanho e cor.
 */
export const IconeBalao = () => (
  <span className="material-symbols-outlined" aria-hidden>
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block" }}
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  </span>
);
