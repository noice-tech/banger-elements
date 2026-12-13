import {useEffect, useState, type ReactNode} from 'react';

export const ClientOnly = ({
	children,
	fallback = null,
}: {
	children: () => ReactNode;
	fallback?: ReactNode;
}) => {
	const [hydrated, setHydrated] = useState(false);
	useEffect(() => setHydrated(true), []);
	return hydrated ? children() : fallback;
};
