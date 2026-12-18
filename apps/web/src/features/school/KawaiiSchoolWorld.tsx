import './KawaiiSchoolWorld.css';

export const SCHOOL_CLASSES = ['7А', '7Б', '8А', '8Б', '9А', '9Б', '10А', '10Б', '11А', '11Б', '12А', '12Б'];

type Props = {
  avatar: string;
  className: string;
};

export default function KawaiiSchoolWorld({ avatar, className }: Props) {
  const params = new URLSearchParams({ avatar, class: className });

  return (
    <section className="kawaii-world-frame">
      <iframe
        className="kawaii-world-iframe"
        src={`${import.meta.env.BASE_URL}kawaii-mini-world.html?${params.toString()}`}
        title="Octoland Kawaii Mini World"
        allow="fullscreen"
      />
    </section>
  );
}
