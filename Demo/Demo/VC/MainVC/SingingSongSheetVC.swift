import UIKit

/// Selection UI only. The presenting controller continues to own the player session.
final class SingingSongSheetVC: UITableViewController {
    var titles: [String] = []
    var selectedIndex: Int?
    var status: String = ""
    var onSelect: ((Int) -> Void)?
    var onRetry: (() -> Void)?

    private let sheetTransition = SingingSongSheetTransition()
    private let header = UIView()
    private let headerTitle = UILabel()
    private let statusLabel = UILabel()
    private let retryButton = UIButton(type: .system)

    init() {
        super.init(style: .plain)
        modalPresentationStyle = .custom
        transitioningDelegate = sheetTransition
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        tableView.rowHeight = 56
        tableView.tableFooterView = UIView()
        tableView.register(UITableViewCell.self, forCellReuseIdentifier: "song")
        headerTitle.font = .preferredFont(forTextStyle: .headline)
        headerTitle.numberOfLines = 0
        statusLabel.font = .preferredFont(forTextStyle: .footnote)
        statusLabel.textColor = .secondaryLabel
        statusLabel.numberOfLines = 0
        let closeButton = UIButton(type: .system)
        closeButton.setTitle("关闭", for: .normal)
        closeButton.addTarget(self, action: #selector(close), for: .touchUpInside)
        retryButton.setTitle("重试", for: .normal)
        retryButton.addTarget(self, action: #selector(retry), for: .touchUpInside)
        for button in [closeButton, retryButton] {
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.setContentHuggingPriority(.required, for: .horizontal)
        }
        let row = UIStackView(arrangedSubviews: [headerTitle, retryButton, closeButton])
        row.axis = .horizontal
        row.spacing = 16
        row.alignment = .center
        let stack = UIStackView(arrangedSubviews: [row, statusLabel])
        stack.axis = .vertical
        stack.spacing = 8
        stack.translatesAutoresizingMaskIntoConstraints = false
        header.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: header.leadingAnchor, constant: 20),
            stack.trailingAnchor.constraint(equalTo: header.trailingAnchor, constant: -20),
            stack.topAnchor.constraint(equalTo: header.topAnchor, constant: 12),
            stack.bottomAnchor.constraint(equalTo: header.bottomAnchor, constant: -16)
        ])
        tableView.tableHeaderView = header
        refresh()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateHeaderSize()
        tableView.contentInset.bottom = view.safeAreaInsets.bottom
    }

    func refresh() {
        guard isViewLoaded else { return }
        headerTitle.text = title ?? "选歌"
        statusLabel.text = status
        statusLabel.isHidden = status.isEmpty
        retryButton.isHidden = onRetry == nil
        updateHeaderSize()
        tableView.reloadData()
    }

    private func updateHeaderSize() {
        let width = tableView.bounds.width
        guard width > 0 else { return }
        let size = header.systemLayoutSizeFitting(
            CGSize(width: width, height: UIView.layoutFittingCompressedSize.height),
            withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel)
        guard header.frame.width != width || header.frame.height != size.height else { return }
        header.frame = CGRect(x: 0, y: 0, width: width, height: size.height)
        tableView.tableHeaderView = header
    }

    @objc private func close() { dismiss(animated: true) }
    @objc private func retry() { onRetry?() }

    override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        titles.count
    }

    override func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: "song", for: indexPath)
        cell.textLabel?.text = titles[indexPath.row]
        cell.textLabel?.numberOfLines = 1
        cell.accessoryType = selectedIndex == indexPath.row ? .checkmark : .none
        return cell
    }

    override func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        tableView.deselectRow(at: indexPath, animated: true)
        guard titles.indices.contains(indexPath.row) else { return }
        onSelect?(indexPath.row)
        dismiss(animated: true)
    }
}

private final class SingingSongSheetTransition: NSObject, UIViewControllerTransitioningDelegate {
    func presentationController(forPresented presented: UIViewController,
                                presenting: UIViewController?,
                                source: UIViewController) -> UIPresentationController? {
        SingingSongPresentationController(presentedViewController: presented, presenting: presenting)
    }
}

private final class SingingSongPresentationController: UIPresentationController {
    private let dimmingView = UIView()

    override var frameOfPresentedViewInContainerView: CGRect {
        guard let container = containerView else { return .zero }
        let height = container.bounds.height * 0.8
        return CGRect(x: 0, y: container.bounds.height - height,
                      width: container.bounds.width, height: height)
    }

    override func presentationTransitionWillBegin() {
        guard let container = containerView else { return }
        dimmingView.backgroundColor = UIColor.black.withAlphaComponent(0.45)
        dimmingView.frame = container.bounds
        dimmingView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        dimmingView.alpha = 0
        dimmingView.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(close)))
        container.insertSubview(dimmingView, at: 0)
        presentedView?.layer.cornerRadius = 18
        presentedView?.layer.maskedCorners = [.layerMinXMinYCorner, .layerMaxXMinYCorner]
        presentedView?.clipsToBounds = true
        if let coordinator = presentedViewController.transitionCoordinator {
            coordinator.animate(alongsideTransition: { _ in self.dimmingView.alpha = 1 })
        } else {
            dimmingView.alpha = 1
        }
    }

    override func dismissalTransitionWillBegin() {
        if let coordinator = presentedViewController.transitionCoordinator {
            coordinator.animate(alongsideTransition: { _ in self.dimmingView.alpha = 0 })
        } else {
            dimmingView.alpha = 0
        }
    }

    override func dismissalTransitionDidEnd(_ completed: Bool) {
        if completed { dimmingView.removeFromSuperview() }
    }

    override func containerViewWillLayoutSubviews() {
        super.containerViewWillLayoutSubviews()
        dimmingView.frame = containerView?.bounds ?? .zero
        presentedView?.frame = frameOfPresentedViewInContainerView
    }

    @objc private func close() { presentedViewController.dismiss(animated: true) }
}
