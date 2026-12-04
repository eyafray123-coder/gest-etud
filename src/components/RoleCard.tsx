interface RoleCardProps {
  title: string;
  description: string;
  icon: string;
  onClick: () => void;
}

function RoleCard({
  
  title,
  description,
  icon,
  onClick,
}: RoleCardProps) {
  return (
    <div className="role-card">
      <div className="role-icon">{icon}</div>

      <h2>{title}</h2>

      <p>{description}</p>

      <button onClick={onClick}>
        Accéder à l'espace
      </button>
    </div>
  );
}

export default RoleCard;
