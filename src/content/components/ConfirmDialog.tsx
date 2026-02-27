import { describeToolCall } from '../../core/guardrails';

interface ConfirmDialogProps {
  method: string;
  path: string;
  toolName: string;
  args: Record<string, unknown>;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ method, path, toolName, args, onConfirm, onCancel }: ConfirmDialogProps) {
  const description = describeToolCall(method, path, args);

  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>Confirm API Call</h3>
        <p>This action will execute a <strong>{method}</strong> request:</p>
        <div className="confirm-detail">
          <div><strong>{toolName}</strong></div>
          <div>{description}</div>
          {Object.keys(args).length > 0 && (
            <pre style={{ marginTop: '8px', fontSize: '11px', whiteSpace: 'pre-wrap' }}>
              {JSON.stringify(args, null, 2)}
            </pre>
          )}
        </div>
        <p>Non-GET requests may modify data. Are you sure?</p>
        <div className="confirm-actions">
          <button className="btn btn--secondary" onClick={onCancel}>Cancel</button>
          <button className="btn btn--danger" onClick={onConfirm}>Execute</button>
        </div>
      </div>
    </div>
  );
}
