export default function SchoolScene() {
  return (
    <div className="pixel-preview-scene" role="img" aria-label="Цэцэрлэг, мод, үүдтэй pixel-art сургууль">
      <div className="pixel-preview-sun" />
      <div className="pixel-preview-cloud pixel-preview-cloud--one" />
      <div className="pixel-preview-cloud pixel-preview-cloud--two" />
      <div className="pixel-preview-hill pixel-preview-hill--back" />
      <div className="pixel-preview-hill pixel-preview-hill--front" />
      <div className="pixel-preview-tree pixel-preview-tree--left"><i /><b /></div>
      <div className="pixel-preview-tree pixel-preview-tree--right"><i /><b /></div>
      <div className="pixel-preview-school">
        <div className="pixel-preview-roof" />
        <div className="pixel-preview-sign">OCTOLEARN</div>
        <div className="pixel-preview-windows">
          <i /><i /><i /><i /><i />
        </div>
        <div className="pixel-preview-door"><i /></div>
        <div className="pixel-preview-steps"><i /><i /><i /></div>
      </div>
      <div className="pixel-preview-path" />
      <div className="pixel-preview-flower pixel-preview-flower--one" />
      <div className="pixel-preview-flower pixel-preview-flower--two" />
      <div className="pixel-preview-flower pixel-preview-flower--three" />
    </div>
  );
}
